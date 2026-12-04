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

    public function test_pos_order_and_kitchen_status_flow(): void
    {
        $h = $this->owner();
        $p = Product::where('name', 'Banku')->first();

        $order = $this->postJson('/api/dashboard/orders', [
            'table_label' => 'Table 4', 'items' => [['product_id' => $p->id, 'quantity' => 2]],
        ], $h)->assertCreated()->assertJsonPath('data.channel', 'in_store')->assertJsonPath('data.total', '80.00')->json('data');

        foreach (['preparing', 'ready', 'picked_up'] as $expected) {
            $this->patchJson("/api/dashboard/orders/{$order['id']}/status", [], $h)->assertOk()->assertJsonPath('data.status', $expected);
        }
        $this->patchJson("/api/dashboard/orders/{$order['id']}/status", [], $h)->assertUnprocessable();
        $this->getJson('/api/dashboard/stats/today', $h)->assertOk()->assertJsonPath('orders', 1)->assertJsonPath('sales', 80);
    }

    public function test_kitchen_role_cannot_edit_menu_but_can_move_orders(): void
    {
        $biz = Business::where('slug', 'a-plus-restaurant')->first();
        User::create(['name' => 'Chef', 'email' => 'chef@subapos.test', 'password' => 'password', 'business_id' => $biz->id, 'role' => 'kitchen']);
        $token = $this->postJson('/api/auth/login', ['email' => 'chef@subapos.test', 'password' => 'password'])->json('token');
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
}
