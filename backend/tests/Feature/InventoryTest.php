<?php

namespace Tests\Feature;

use App\Models\Ingredient;
use App\Models\Order;
use App\Models\StockMovement;
use App\Models\User;

/** PRD INV-01 / INV-02: ingredients, recipes, an append-only ledger, no overselling, suppliers and purchase orders. */
class InventoryTest extends ApiTestCase
{
    private function ingredient(array $over = [], ?array $h = null): array
    {
        return $this->postJson('/api/dashboard/inventory/ingredients', $over + ['name' => 'Corn dough', 'unit' => 'g', 'opening_qty' => 1000, 'low_at' => 300, 'cost_minor' => 2], $h ?? $this->owner())->assertCreated()->json('data');
    }

    private function recipe(string $product, array $lines, ?array $h = null): void
    {
        $this->app['auth']->forgetGuards();
        $this->putJson('/api/dashboard/inventory/recipes/'.$this->product($product)->id, ['lines' => $lines], $h ?? $this->owner())->assertOk();
    }

    private function stock(int $id): float
    {
        return (float) Ingredient::findOrFail($id)->stock_qty;
    }

    public function test_a_paid_order_uses_ingredients_through_the_recipe_and_the_ledger_explains_it(): void
    {
        $ing = $this->ingredient();
        $this->recipe('Banku', [['ingredient_id' => $ing['id'], 'quantity' => 200]]);
        $this->assertDatabaseHas('stock_movements', ['ingredient_id' => $ing['id'], 'type' => 'opening', 'balance_after' => 1000]);

        $this->paid($this->items('Banku', 2));
        $order = Order::firstOrFail();
        $this->assertSame(600.0, $this->stock($ing['id']));
        $this->assertDatabaseHas('stock_movements', ['ingredient_id' => $ing['id'], 'type' => 'sale', 'order_id' => $order->id, 'balance_after' => 600]);

        $list = $this->getJson('/api/dashboard/inventory/ingredients', $this->owner())->assertOk();
        $this->assertSame(0, $list->json('low_count'));
        $this->assertSame(1200, $list->json('stock_value_minor')); // 600 g at 2 pesewas

        $this->paid($this->items('Banku', 2));
        $list = $this->getJson('/api/dashboard/inventory/ingredients', $this->owner())->assertOk();
        $this->assertSame(1, $list->json('low_count'));
        $this->assertTrue($list->json('data.0.low'));
    }

    public function test_checkout_cannot_oversell_and_an_expired_checkout_frees_the_stock(): void
    {
        $ing = $this->ingredient(['opening_qty' => 400]);
        $this->recipe('Banku', [['ingredient_id' => $ing['id'], 'quantity' => 200]]);

        $this->intent($this->items('Banku', 2))->assertSuccessful(); // reserves all 400 g
        $this->intent($this->items('Banku', 1))->assertUnprocessable()->assertJsonValidationErrors('items');
        $banku = collect($this->getJson('/api/stores/a-plus-restaurant')->json('products'))->firstWhere('name', 'Banku');
        $this->assertTrue($banku['sold_out']);

        $this->travel(16)->minutes(); // the open checkout expires
        $banku = collect($this->getJson('/api/stores/a-plus-restaurant')->json('products'))->firstWhere('name', 'Banku');
        $this->assertFalse($banku['sold_out']);
        $this->intent($this->items('Banku', 2))->assertSuccessful();
        $this->travelBack();

        // Two buyers for the last portion: only one can hold it.
        \App\Models\CheckoutIntent::query()->update(['expires_at' => now()->subMinute()]);
        Ingredient::whereKey($ing['id'])->update(['stock_qty' => 200]);
        $this->intent($this->items('Banku', 1))->assertSuccessful();
        $this->intent($this->items('Banku', 1))->assertUnprocessable();

        // A product with no recipe is never blocked by this.
        $this->intent($this->items('Beef Waakye', 1))->assertSuccessful();
    }

    public function test_cancelling_before_preparation_restores_stock_and_after_it_records_waste(): void
    {
        $ing = $this->ingredient();
        $this->recipe('Banku', [['ingredient_id' => $ing['id'], 'quantity' => 200]]);

        $this->paid($this->items('Banku', 1));
        $a = Order::firstOrFail();
        $this->assertSame(800.0, $this->stock($ing['id']));
        $this->patchJson("/api/dashboard/orders/{$a->id}/status", ['status' => 'cancelled'], $this->owner())->assertOk();
        $this->assertSame(1000.0, $this->stock($ing['id'])); // restored
        $this->assertDatabaseHas('stock_movements', ['order_id' => $a->id, 'type' => 'cancel_restore']);

        $this->paid($this->items('Banku', 1));
        $b = Order::latest('id')->firstOrFail();
        $this->patchJson("/api/dashboard/orders/{$b->id}/status", ['status' => 'preparing'], $this->owner())->assertOk();
        $this->patchJson("/api/dashboard/orders/{$b->id}/status", ['status' => 'cancelled'], $this->owner())->assertOk();
        $this->assertSame(800.0, $this->stock($ing['id'])); // used, not restored
        $this->assertDatabaseHas('stock_movements', ['order_id' => $b->id, 'type' => 'waste']);
        $this->assertSame(0, StockMovement::where('order_id', $b->id)->where('type', 'cancel_restore')->count());
    }

    public function test_manual_movements_need_reasons_never_go_below_zero_and_the_ledger_is_append_only(): void
    {
        $ing = $this->ingredient();
        $tok = $this->owner();
        $h = fn () => $tok;
        $url = "/api/dashboard/inventory/ingredients/{$ing['id']}/movements";

        $this->postJson($url, ['type' => 'receipt', 'quantity' => 500, 'unit_cost_minor' => 3], $h())->assertCreated();
        $this->assertSame(1500.0, $this->stock($ing['id']));
        $this->assertSame(3, Ingredient::find($ing['id'])->cost_minor);

        $this->postJson($url, ['type' => 'waste', 'quantity' => 100], $h())->assertUnprocessable(); // a reason is required
        $this->postJson($url, ['type' => 'waste', 'quantity' => 100, 'reason' => 'Spilled'], $h())->assertCreated();
        $this->postJson($url, ['type' => 'waste', 'quantity' => 99999, 'reason' => 'Too much'], $h())->assertUnprocessable(); // never negative
        $this->assertSame(1400.0, $this->stock($ing['id']));

        $this->postJson($url, ['type' => 'count', 'quantity' => 1350, 'reason' => 'Shelf count'], $h())->assertCreated();
        $this->assertSame(1350.0, $this->stock($ing['id']));
        $this->assertDatabaseHas('stock_movements', ['ingredient_id' => $ing['id'], 'type' => 'count', 'quantity' => -50, 'balance_after' => 1350]);
        $this->postJson($url, ['type' => 'adjustment', 'quantity' => 10], $h())->assertUnprocessable();

        $rows = $this->getJson($url, $h())->assertOk()->json('data');
        $this->assertSame('count', $rows[0]['type']);

        $m = StockMovement::firstOrFail();
        $this->expectException(\LogicException::class);
        $m->update(['quantity' => 1]);
    }

    public function test_the_ledger_rows_cannot_be_deleted_either(): void
    {
        $ing = $this->ingredient();
        $this->expectException(\LogicException::class);
        StockMovement::where('ingredient_id', $ing['id'])->firstOrFail()->delete();
    }

    public function test_who_may_touch_inventory(): void
    {
        $ing = $this->ingredient();
        $url = "/api/dashboard/inventory/ingredients/{$ing['id']}/movements";

        $stock = $this->login('stock@pastapos.test');
        $this->postJson($url, ['type' => 'receipt', 'quantity' => 5], $stock)->assertCreated();
        $this->app['auth']->forgetGuards();
        $this->postJson('/api/dashboard/inventory/ingredients', ['name' => 'Pepper', 'unit' => 'g'], $this->login('stock@pastapos.test'))->assertCreated();

        // The accountant reads, nothing more. Cashiers and kitchen staff are shut out.
        $acc = $this->login('accountant@pastapos.test');
        $this->getJson('/api/dashboard/inventory/ingredients', $acc)->assertOk();
        $this->app['auth']->forgetGuards();
        $this->postJson($url, ['type' => 'receipt', 'quantity' => 5], $this->login('accountant@pastapos.test'))->assertForbidden();
        foreach (['cashier@pastapos.test', 'kitchen@pastapos.test', 'pickup@pastapos.test'] as $email) {
            $this->app['auth']->forgetGuards();
            $this->assertSame(403, $this->getJson('/api/dashboard/inventory/ingredients', $this->login($email))->status(), $email);
        }

        // Stock is business-wide: staff limited to one branch cannot use it.
        $branch = $this->postJson('/api/dashboard/branches', ['name' => 'East'], $this->owner())->assertCreated()->json('data.id');
        User::where('email', 'stock@pastapos.test')->update(['branch_id' => $branch]);
        $this->app['auth']->forgetGuards();
        $this->getJson('/api/dashboard/inventory/ingredients', $this->login('stock@pastapos.test'))->assertForbidden();
    }

    public function test_suppliers_and_purchase_orders_flow_into_the_ledger(): void
    {
        $flour = $this->ingredient(['name' => 'Flour', 'unit' => 'kg', 'opening_qty' => 0, 'cost_minor' => null]);
        $oil = $this->ingredient(['name' => 'Oil', 'unit' => 'l', 'opening_qty' => 0, 'cost_minor' => null]);
        $tok = $this->owner();
        $o = fn () => $tok;

        $sup = $this->postJson('/api/dashboard/suppliers', ['name' => 'Makola Traders', 'phone' => '0240000001'], $o())->assertCreated()->json('data.id');
        $this->postJson('/api/dashboard/suppliers', ['name' => 'Makola Traders'], $o())->assertUnprocessable();

        $po = $this->postJson('/api/dashboard/purchase-orders', ['supplier_id' => $sup, 'lines' => [
            ['ingredient_id' => $flour['id'], 'quantity' => 50, 'unit_cost_minor' => 900],
            ['ingredient_id' => $oil['id'], 'quantity' => 20, 'unit_cost_minor' => 2500],
        ]], $o())->assertCreated()->json('data');
        $this->assertSame('draft', $po['status']);
        $lines = collect($po['lines']);

        $recv = fn (array $body) => $this->postJson("/api/dashboard/purchase-orders/{$po['id']}/receive", $body, $o());
        $recv(['lines' => [['id' => $lines[0]['id'], 'quantity' => 10]]])->assertStatus(409); // not sent yet

        $this->postJson("/api/dashboard/purchase-orders/{$po['id']}/order", [], $o())->assertOk()->assertJsonPath('data.status', 'ordered');
        $recv(['invoice_number' => 'INV-77', 'lines' => [['id' => $lines[0]['id'], 'quantity' => 30]]])->assertOk()->assertJsonPath('data.status', 'ordered');
        $this->assertSame(30.0, $this->stock($flour['id']));
        $this->assertSame(900, Ingredient::find($flour['id'])->cost_minor);
        $this->assertDatabaseHas('stock_movements', ['ingredient_id' => $flour['id'], 'type' => 'receipt', 'purchase_order_id' => $po['id'], 'unit_cost_minor' => 900]);

        $recv(['lines' => [['id' => $lines[0]['id'], 'quantity' => 30]]])->assertUnprocessable(); // more than ordered
        $this->postJson("/api/dashboard/purchase-orders/{$po['id']}/cancel", [], $o())->assertStatus(409); // goods already received

        $recv(['lines' => [['id' => $lines[0]['id'], 'quantity' => 20], ['id' => $lines[1]['id'], 'quantity' => 20]]])->assertOk()->assertJsonPath('data.status', 'received')->assertJsonPath('data.invoice_number', 'INV-77');
        $this->assertSame(50.0, $this->stock($flour['id']));
        $this->assertSame(20.0, $this->stock($oil['id']));

        $list = $this->getJson('/api/dashboard/inventory/ingredients', $o())->assertOk();
        $this->assertSame(50 * 900 + 20 * 2500, $list->json('stock_value_minor'));
        $this->assertCount(1, $this->getJson('/api/dashboard/purchase-orders?status=received', $o())->json('data'));
    }
}
