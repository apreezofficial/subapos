<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\Customer;
use App\Models\Order;

class PublicStoreTest extends ApiTestCase
{
    public function test_store_lists_menu_and_extras_separately(): void
    {
        $res = $this->getJson('/api/stores/a-plus-restaurant')->assertOk();
        $this->assertCount(54, $res->json('products')); // 45 starter meals + 9 test fixtures
        $this->assertCount(18, $res->json('extras')); // 15 starter extras + 3 test fixtures
        $res->assertJsonPath('store.primary_color', '#0c513f');
    }

    public function test_unknown_store_404(): void
    {
        $this->getJson('/api/stores/nope')->assertNotFound();
    }

    public function test_direct_order_creation_is_gone(): void
    {
        $this->postJson('/api/stores/a-plus-restaurant/orders', [])->assertStatus(410);
    }

    public function test_prices_come_from_the_database_with_code_and_points(): void
    {
        $res = $this->intent($this->items('Assorted Meat Noodles'), ['discount_code' => 'welcome', 'points_used' => 100, 'total_minor' => 1])->assertCreated();

        // 16000 - 1000 (100 points) - 1600 (10% WELCOME) = 13400 pesewas. The client-sent total is ignored.
        $res->assertJsonPath('intent.total_minor', 13400)->assertJsonPath('intent.status', 'awaiting_payment');
        $this->assertSame(0, Order::count(), 'an intent is not an order');

        $this->paid($this->items('Assorted Meat Noodles'), ['discount_code' => 'welcome', 'points_used' => 100]);
        $order = Order::firstOrFail();
        $this->assertSame('134.00', $order->total);
        $this->assertStringStartsWith('ORD-', $order->code);
        // 240 - 100 spent + 13 earned (floor(134/10))
        $this->assertSame(153, Customer::where('phone', '0240000000')->value('points'));
    }

    public function test_cannot_order_other_businesses_products_or_bad_codes(): void
    {
        $other = Business::create(['name' => 'Other', 'slug' => 'other']);
        $foreign = $other->products()->create(['name' => 'X', 'price' => 1]);

        $this->intent([['product_id' => $foreign->id, 'quantity' => 1]])->assertUnprocessable();
        $this->intent($this->items('Beef Stew'), ['discount_code' => 'NOPE'])->assertUnprocessable()->assertJsonValidationErrors('discount_code');
    }

    public function test_spin_reward_token_is_single_use(): void
    {
        \App\Models\Business::query()->update(['spin_enabled' => true]); // the game is off by default
        // Only a winning prize exists, so the spin is deterministic (and never hits the rate limit).
        $biz = Business::where('slug', 'a-plus-restaurant')->first();
        $biz->spinPrizes()->delete();
        $biz->spinPrizes()->create(['label' => '10% OFF', 'kind' => 'percent', 'value' => 10, 'weight' => 1]);
        $token = $this->postJson('/api/stores/a-plus-restaurant/spin')->assertOk()->json('reward_token');
        $this->assertNotNull($token);

        $first = $this->intent($this->items('Beef Stew', 2), ['reward_token' => $token])->assertCreated()->json('intent.total_minor');
        $second = $this->intent($this->items('Beef Stew', 2), ['reward_token' => $token, 'customer_phone' => '0241111111'])->assertCreated()->json('intent.total_minor');

        $this->assertLessThan(12000, $first);
        $this->assertSame(12000, $second, 'a reward can only be used once');
    }

    public function test_customer_tracks_by_private_checkout_id_not_order_number(): void
    {
        $id = $this->paid($this->items('Beef Stew', 2));

        $res = $this->getJson("/api/checkouts/$id")->assertOk()->assertJsonPath('order.status', 'placed')->assertJsonPath('intent.status', 'paid');
        $this->assertNull($res->json('order.collection_code'), 'the collection code is only shown once the order is ready');
        $this->getJson('/api/checkouts/ci_doesnotexist')->assertNotFound();
        $this->getJson('/api/stores/a-plus-restaurant/orders/ORD-000001')->assertNotFound();
    }

    public function test_a_reward_is_not_lost_when_the_cart_is_rejected(): void
    {
        \App\Models\Business::query()->update(['spin_enabled' => true]); // the game is off by default
        // A free-item prize makes a single-item cart cost GH₵0, which is refused.
        $biz = Business::where('slug', 'a-plus-restaurant')->first();
        $biz->spinPrizes()->delete();
        $biz->spinPrizes()->create(['label' => 'FREE ITEM', 'kind' => 'free_item', 'weight' => 1]);
        $token = $this->postJson('/api/stores/a-plus-restaurant/spin')->assertOk()->json('reward_token');
        $this->assertNotNull($token);

        $this->intent($this->items('Beef Stew', 1), ['reward_token' => $token])->assertUnprocessable();
        // The same reward still works on a bigger cart.
        $this->intent($this->items('Beef Stew', 2), ['reward_token' => $token])->assertCreated()->assertJsonPath('intent.total_minor', 6000);
    }
}
