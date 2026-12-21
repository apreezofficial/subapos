<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\Product;
use App\Models\User;

class DashboardTest extends ApiTestCase
{
    public function test_requires_auth(): void
    {
        $this->getJson('/api/dashboard/products')->assertUnauthorized();
    }

    public function test_product_crud_and_audit_log(): void
    {
        $h = $this->owner();
        $id = $this->postJson('/api/dashboard/products', ['name' => 'Kelewele', 'price' => 25.5], $h)->assertCreated()->json('data.id');
        $this->putJson("/api/dashboard/products/$id", ['price' => 30], $h)->assertOk()->assertJsonPath('data.price', '30.00');
        $this->deleteJson("/api/dashboard/products/$id", [], $h)->assertOk();
        $this->assertDatabaseCount('audit_logs', 3);
    }

    public function test_tenant_isolation(): void
    {
        $other = Business::create(['name' => 'Other', 'slug' => 'other']);
        $foreign = $other->products()->create(['name' => 'X', 'price' => 1]);
        $h = $this->owner();

        $this->getJson("/api/dashboard/products/{$foreign->id}", $h)->assertNotFound();
        $this->deleteJson("/api/dashboard/products/{$foreign->id}", [], $h)->assertNotFound();
        $this->assertDatabaseHas('products', ['id' => $foreign->id]);
    }

    public function test_cash_sale_needs_an_open_shift_then_flows_through_the_kitchen(): void
    {
        $h = $this->owner();
        $sale = fn (array $extra = []) => $this->postJson('/api/dashboard/orders', [
            'kind' => 'dine_in', 'table_label' => '4', 'method' => 'cash', 'items' => $this->items('Banku', 2),
        ] + $extra, $h);

        $sale()->assertStatus(409); // no shift yet: no cash
        $this->postJson('/api/dashboard/shift/open', ['float_minor' => 10000], $h)->assertCreated();

        $order = $sale()->assertCreated()->assertJsonPath('data.channel', 'in_store')->assertJsonPath('data.total_minor', 8000)
            ->assertJsonPath('data.payment_status', 'verified')->json('data');

        foreach (['preparing', 'ready', 'picked_up'] as $expected) {
            $this->patchJson("/api/dashboard/orders/{$order['id']}/status", [], $h)->assertOk()->assertJsonPath('data.status', $expected);
        }
        $this->patchJson("/api/dashboard/orders/{$order['id']}/status", [], $h)->assertUnprocessable();
        $this->getJson('/api/dashboard/stats/today', $h)->assertOk()->assertJsonPath('orders', 1)->assertJsonPath('sales', 80);
        $this->getJson('/api/dashboard/shift', $h)->assertOk()->assertJsonPath('shift.cash_sales_minor', 8000)->assertJsonPath('shift.expected_minor', 18000);
    }

    public function test_card_and_momo_at_the_terminal_wait_for_the_gateway(): void
    {
        $h = $this->owner();
        $intent = $this->postJson('/api/dashboard/orders', ['kind' => 'takeaway', 'method' => 'momo', 'items' => $this->items('Banku')], $h)
            ->assertCreated()->json('intent');
        $this->assertSame(0, \App\Models\Order::count());

        $txn = $this->startPay($intent['public_id'])->assertCreated()->json('attempt.txn_id');
        $this->gateway($txn, 'approve')->assertJsonPath('results.0.outcome', 'released');
        $this->assertSame(1, \App\Models\Order::count());
    }

    public function test_discounts_above_the_limit_need_a_manager_and_are_audited(): void
    {
        $this->postJson('/api/dashboard/shift/open', ['float_minor' => 0], $this->owner())->assertCreated();
        $biz = Business::where('slug', 'a-plus-restaurant')->first();
        User::create(['name' => 'Waiter', 'email' => 'w@pastapos.test', 'password' => 'password', 'business_id' => $biz->id, 'role' => 'waiter']);
        $waiter = $this->login('w@pastapos.test');
        $owner = $this->owner();
        $this->app['auth']->forgetGuards();

        $body = fn (int $pct) => ['method' => 'cash', 'items' => $this->items('Assorted Meat Noodles'), 'discount' => ['type' => 'percent', 'value' => $pct, 'reason' => 'Regular guest']];
        $this->postJson('/api/dashboard/orders', $body(25), $waiter)->assertForbidden();
        $this->app['auth']->forgetGuards();
        $this->postJson('/api/dashboard/orders', $body(5), $waiter)->assertCreated()->assertJsonPath('data.total_minor', 15200);
        $this->app['auth']->forgetGuards();
        $this->postJson('/api/dashboard/orders', $body(25), $owner)->assertCreated()->assertJsonPath('data.total_minor', 12000);
        $this->assertDatabaseHas('audit_logs', ['action' => 'discount.denied']);
    }

    public function test_refunds_need_a_manager_reason_and_never_exceed_what_was_paid(): void
    {
        $h = $this->owner();
        $this->postJson('/api/dashboard/shift/open', ['float_minor' => 0], $h);
        $order = $this->postJson('/api/dashboard/orders', ['method' => 'cash', 'items' => $this->items('Assorted Meat Noodles')], $h)->json('data');
        $url = "/api/dashboard/orders/{$order['id']}/refund";

        $biz = Business::where('slug', 'a-plus-restaurant')->first();
        User::create(['name' => 'Chef', 'email' => 'chef2@pastapos.test', 'password' => 'password', 'business_id' => $biz->id, 'role' => 'kitchen']);
        $chef = $this->login('chef2@pastapos.test');
        $this->postJson($url, ['reason' => 'x'], $chef)->assertForbidden();
        $this->app['auth']->forgetGuards();

        $this->postJson($url, [], $h)->assertUnprocessable(); // reason required
        $this->postJson($url, ['reason' => 'cold', 'amount_minor' => 99999], $h)->assertUnprocessable();
        $this->postJson($url, ['reason' => 'cold', 'amount_minor' => 5000], $h)->assertOk()->assertJsonPath('order.payment_status', 'partially_refunded');
        $this->postJson($url, ['reason' => 'again', 'amount_minor' => 11001], $h)->assertUnprocessable(); // only 11000 left
        $this->postJson($url, ['reason' => 'rest'], $h)->assertOk()->assertJsonPath('order.payment_status', 'refunded')->assertJsonPath('order.refunded_minor', 16000);
        $this->assertSame(2, \App\Models\Refund::count());
    }

    public function test_kitchen_role_cannot_edit_menu_but_can_move_orders(): void
    {
        $biz = Business::where('slug', 'a-plus-restaurant')->first();
        User::create(['name' => 'Chef', 'email' => 'chef@pastapos.test', 'password' => 'password', 'business_id' => $biz->id, 'role' => 'kitchen']);
        $token = $this->postJson('/api/auth/login', ['email' => 'chef@pastapos.test', 'password' => 'password'])->json('token');
        $h = ['Authorization' => "Bearer $token"];

        $this->postJson('/api/dashboard/products', ['name' => 'X', 'price' => 1], $h)->assertForbidden();
        $this->getJson('/api/dashboard/orders', $h)->assertOk();
    }

    public function test_storefront_update_validates_color(): void
    {
        $h = $this->owner();
        $this->putJson('/api/dashboard/storefront', ['primary_color' => 'green'], $h)->assertUnprocessable();
        $this->putJson('/api/dashboard/storefront', ['name' => 'New Name', 'primary_color' => '#ff884d'], $h)
            ->assertOk()->assertJsonPath('storefront.primary_color', '#ff884d')->assertJsonPath('business.name', 'New Name');
    }

    public function test_a_manager_can_add_a_dish_with_an_uploaded_photo_and_it_appears_on_the_public_menu(): void
    {
        $h = $this->owner();
        $cat = $this->postJson('/api/dashboard/categories', ['name' => 'Specials'], $h)->assertCreated()->json('data.id');
        $photo = 'data:image/jpeg;base64,'.base64_encode(str_repeat('x', 500));
        $p = $this->postJson('/api/dashboard/products', ['name' => 'Test Photo Dish', 'price' => 25, 'category_id' => $cat, 'station' => 'wok', 'image_url' => $photo], $h)
            ->assertCreated()->json('data');
        $this->assertSame($photo, $p['image_url']);

        $this->getJson('/api/stores/a-plus-restaurant')->assertOk()->assertJsonFragment(['name' => 'Test Photo Dish']);
        $this->putJson("/api/dashboard/products/{$p['id']}", ['price' => 30, 'is_available' => false], $h)->assertOk()->assertJsonPath('data.price', '30.00');
        $this->getJson('/api/stores/a-plus-restaurant')->assertJsonMissing(['name' => 'Test Photo Dish']);
        $this->deleteJson("/api/dashboard/products/{$p['id']}", [], $h)->assertOk();
    }

    public function test_a_dish_photo_must_be_an_image_link_or_a_small_image_not_arbitrary_text(): void
    {
        $h = $this->owner();
        $this->postJson('/api/dashboard/products', ['name' => 'X', 'price' => 1, 'image_url' => 'javascript:alert(1)'], $h)->assertUnprocessable();
        $this->postJson('/api/dashboard/products', ['name' => 'X', 'price' => 1, 'image_url' => 'data:image/png;base64,'.str_repeat('A', 300001)], $h)->assertUnprocessable();
    }
}
