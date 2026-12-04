<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\Customer;
use App\Models\Product;

class PublicStoreTest extends ApiTestCase
{
    public function test_store_lists_menu_and_extras_separately(): void
    {
        $res = $this->getJson('/api/stores/a-plus-restaurant')->assertOk();
        $this->assertCount(9, $res->json('products'));
        $this->assertCount(4, $res->json('extras'));
        $res->assertJsonPath('store.primary_color', '#0c513f');
    }

    public function test_unknown_store_404(): void
    {
        $this->getJson('/api/stores/nope')->assertNotFound();
    }

    public function test_order_prices_come_from_the_database_with_code_and_points(): void
    {
        $noodles = Product::where('name', 'Assorted Meat Noodles')->first(); // GH₵160

        $res = $this->postJson('/api/stores/a-plus-restaurant/orders', [
            'customer_name' => 'Ama', 'customer_phone' => '0240000000',
            'items' => [['product_id' => $noodles->id, 'quantity' => 1]],
            'discount_code' => 'welcome', 'points_used' => 100,
        ])->assertCreated();

        // 160 - 10 (100 points) - 16 (10% WELCOME) = 134
        $res->assertJsonPath('order.subtotal', '160.00')->assertJsonPath('order.total', '134.00')->assertJsonPath('order.status', 'placed');
        $this->assertStringStartsWith('ORD-', $res->json('order.code'));
        // 240 - 100 spent + 13 earned (floor(134/10))
        $this->assertSame(153, Customer::where('phone', '0240000000')->value('points'));
    }

    public function test_cannot_order_other_businesses_products_or_bad_codes(): void
    {
        $other = Business::create(['name' => 'Other', 'slug' => 'other']);
        $foreign = $other->products()->create(['name' => 'X', 'price' => 1]);

        $this->postJson('/api/stores/a-plus-restaurant/orders', [
            'customer_name' => 'A', 'customer_phone' => '1', 'items' => [['product_id' => $foreign->id, 'quantity' => 1]],
        ])->assertUnprocessable();

        $p = Product::first();
        $this->postJson('/api/stores/a-plus-restaurant/orders', [
            'customer_name' => 'A', 'customer_phone' => '1', 'items' => [['product_id' => $p->id, 'quantity' => 1]], 'discount_code' => 'NOPE',
        ])->assertUnprocessable()->assertJsonValidationErrors('discount_code');
    }

    public function test_spin_reward_token_is_single_use(): void
    {
        $p = Product::where('name', 'Beef Stew')->first(); // GH₵60
        $token = null;
        for ($i = 0; $i < 100 && ! $token; $i++) { // retry until a winning spin
            $token = $this->postJson('/api/stores/a-plus-restaurant/spin')->assertOk()->json('reward_token');
        }
        $this->assertNotNull($token);

        $body = fn () => ['customer_name' => 'A', 'customer_phone' => '1', 'items' => [['product_id' => $p->id, 'quantity' => 1]], 'reward_token' => $token];
        $first = $this->postJson('/api/stores/a-plus-restaurant/orders', $body())->assertCreated()->json('order.total');
        $second = $this->postJson('/api/stores/a-plus-restaurant/orders', $body())->assertCreated()->json('order.total');

        $this->assertLessThan(60, (float) $first);
        $this->assertSame('60.00', $second);
    }

    public function test_tracking_by_code(): void
    {
        $p = Product::first();
        $code = $this->postJson('/api/stores/a-plus-restaurant/orders', [
            'customer_name' => 'A', 'customer_phone' => '1', 'items' => [['product_id' => $p->id, 'quantity' => 2]],
        ])->json('order.code');

        $this->getJson("/api/stores/a-plus-restaurant/orders/$code")->assertOk()->assertJsonPath('order.status', 'placed');
        $this->getJson('/api/stores/a-plus-restaurant/orders/ORD-999999')->assertNotFound();
    }
}
