<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\Product;

/** PRD section 2: pickup and dispatch staff, the stock officer and the accountant each get only their own functions. */
class RolesTest extends ApiTestCase
{
    private function pickup(): array { return $this->login('pickup@pastapos.test'); }
    private function stock(): array { return $this->login('stock@pastapos.test'); }
    private function accountant(): array { return $this->login('accountant@pastapos.test'); }

    private function readyOrder(): Order
    {
        $this->paid($this->items('Banku'));
        $o = Order::firstOrFail();
        $this->patchJson("/api/dashboard/orders/{$o->id}/status", ['status' => 'ready'], $this->owner())->assertOk();

        return $o->fresh();
    }

    public function test_pickup_staff_see_ready_orders_and_hand_them_over_with_the_code_and_nothing_else(): void
    {
        $o = $this->readyOrder();
        $h = $this->pickup();

        $this->getJson('/api/dashboard/orders', $h)->assertOk();
        $this->postJson("/api/dashboard/orders/{$o->id}/handover", ['code' => '0000'], $h)->assertForbidden();
        $this->postJson("/api/dashboard/orders/{$o->id}/handover", ['code' => $o->collection_code], $h)->assertOk()->assertJsonPath('data.status', 'picked_up');
        $this->assertDatabaseHas('audit_logs', ['action' => 'handover', 'user_id' => \App\Models\User::where('email', 'pickup@pastapos.test')->value('id')]);

        // Not the kitchen, the terminal, the menu or the money.
        $this->patchJson("/api/dashboard/orders/{$o->id}/status", ['status' => 'preparing'], $h)->assertForbidden();
        $this->patchJson("/api/dashboard/orders/{$o->id}/tickets/kitchen", [], $h)->assertForbidden();
        $this->postJson('/api/dashboard/orders', ['method' => 'cash', 'items' => $this->items('Banku')], $h)->assertForbidden();
        $this->postJson("/api/dashboard/orders/{$o->id}/refund", ['reason' => 'x'], $h)->assertForbidden();
        foreach (['/products', '/payments', '/audit', '/reports/x', '/stats/today', '/shift', '/floor-plan', '/qr-tokens', '/discount-codes'] as $path) {
            $this->assertSame(403, $this->getJson("/api/dashboard$path", $h)->status(), "GET $path");
        }
    }

    public function test_the_stock_officer_changes_stock_counts_and_only_stock_counts(): void
    {
        $p = $this->product('Banku');
        $h = $this->stock();

        $this->getJson('/api/dashboard/products', $h)->assertOk();
        $this->putJson("/api/dashboard/products/{$p->id}", ['stock' => 42], $h)->assertOk()->assertJsonPath('data.stock', 42);
        $this->assertDatabaseHas('audit_logs', ['action' => 'product.stock']);

        $price = $p->fresh()->price;
        $this->putJson("/api/dashboard/products/{$p->id}", ['stock' => 5, 'price' => 1], $h)->assertForbidden();
        $this->putJson("/api/dashboard/products/{$p->id}", ['is_available' => false], $h)->assertForbidden();
        $this->putJson("/api/dashboard/products/{$p->id}", ['stock' => -1], $h)->assertUnprocessable();
        $this->assertEquals($price, $p->fresh()->price);
        $this->assertSame(42, $p->fresh()->stock);
        $this->postJson('/api/dashboard/products', ['name' => 'New', 'price' => 1], $h)->assertForbidden();
        $this->deleteJson("/api/dashboard/products/{$p->id}", [], $h)->assertForbidden();

        // No orders, payments, reports or kitchen.
        foreach (['/orders', '/payments', '/audit', '/reports/x', '/stats/today', '/floor-plan', '/shift'] as $path) {
            $this->assertSame(403, $this->getJson("/api/dashboard$path", $h)->status(), "GET $path");
        }
    }

    public function test_the_accountant_reads_the_money_and_cannot_change_anything(): void
    {
        $o = $this->readyOrder();
        $h = $this->accountant();

        foreach (['/orders', '/payments', '/audit', '/reports/x', '/stats/today'] as $path) {
            $this->getJson("/api/dashboard$path", $h)->assertOk();
        }
        $this->getJson("/api/dashboard/orders/{$o->id}", $h)->assertOk();

        // Read only: no kitchen edits, no sales, no handover, no refunds, no menu or stock edits.
        $this->patchJson("/api/dashboard/orders/{$o->id}/status", ['status' => 'preparing'], $h)->assertForbidden();
        $this->patchJson("/api/dashboard/orders/{$o->id}/tickets/kitchen", [], $h)->assertForbidden();
        $this->postJson('/api/dashboard/orders', ['method' => 'cash', 'items' => $this->items('Banku')], $h)->assertForbidden();
        $this->postJson("/api/dashboard/orders/{$o->id}/handover", ['code' => $o->collection_code], $h)->assertForbidden();
        $this->postJson("/api/dashboard/orders/{$o->id}/refund", ['reason' => 'x'], $h)->assertForbidden();
        $this->putJson('/api/dashboard/products/'.Product::first()->id, ['stock' => 1], $h)->assertForbidden();
        $this->getJson('/api/dashboard/products', $h)->assertForbidden();
        $this->getJson('/api/dashboard/floor-plan', $h)->assertForbidden();
        $this->postJson('/api/dashboard/shift/open', ['float_minor' => 0], $h)->assertForbidden();
    }

    public function test_existing_roles_keep_what_they_had(): void
    {
        $kitchen = $this->login('kitchen@pastapos.test');
        $this->getJson('/api/dashboard/orders', $kitchen)->assertOk();
        $this->getJson('/api/dashboard/floor-plan', $kitchen)->assertOk();
        $this->getJson('/api/dashboard/products', $kitchen)->assertOk();

        $cashier = $this->login('cashier@pastapos.test');
        $this->getJson('/api/dashboard/orders', $cashier)->assertOk();
        $this->getJson('/api/dashboard/reports/x', $cashier)->assertOk();
        $this->getJson('/api/dashboard/payments', $cashier)->assertForbidden();
    }
}
