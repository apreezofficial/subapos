<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\Order;

/** KIT-11 (stations and split tickets) and POS-11 (barcodes). */
class StationsTest extends ApiTestCase
{
    private function mixedOrder(): Order
    {
        $this->paid([
            ['product_id' => $this->product('1/4 Grilled Chicken')->id, 'quantity' => 1],
            ['product_id' => $this->product('Assorted Meat Noodles')->id, 'quantity' => 2],
            ['product_id' => $this->product('Banku')->id, 'quantity' => 1],
        ]);
        return Order::with('tickets')->firstOrFail();
    }

    public function test_a_paid_order_is_split_into_one_ticket_per_station(): void
    {
        $o = $this->mixedOrder();

        $this->assertEqualsCanonicalizing(['grill', 'wok', 'pots'], $o->tickets->pluck('station')->all());
        $this->assertSame([['name' => 'Assorted Meat Noodles', 'qty' => 2]], $o->tickets->firstWhere('station', 'wok')->lines);
        $this->assertTrue($o->tickets->every(fn ($t) => $t->status === 'queued'));
    }

    public function test_order_is_ready_only_when_every_station_is_ready(): void
    {
        $o = $this->mixedOrder();
        $h = $this->owner();
        $adv = fn (string $st) => $this->patchJson("/api/dashboard/orders/{$o->id}/tickets/$st", [], $h);

        $adv('grill')->assertOk()->assertJsonPath('data.status', 'preparing');
        $adv('grill')->assertOk()->assertJsonPath('data.status', 'preparing'); // grill ready, others still queued
        $adv('wok'); $adv('wok');
        $adv('pots')->assertOk()->assertJsonPath('data.status', 'preparing');
        $adv('pots')->assertOk()->assertJsonPath('data.status', 'ready');
        $adv('pots')->assertStatus(409); // already ready
    }

    public function test_cannot_touch_another_tenants_tickets(): void
    {
        $o = $this->mixedOrder();
        $other = Business::create(['name' => 'Other', 'slug' => 'other']);
        $o->update(['business_id' => $other->id]);

        $this->patchJson("/api/dashboard/orders/{$o->id}/tickets/grill", [], $this->owner())->assertNotFound();
    }

    public function test_manual_status_override_keeps_tickets_in_step(): void
    {
        $o = $this->mixedOrder();
        $this->patchJson("/api/dashboard/orders/{$o->id}/status", ['status' => 'ready'], $this->owner())->assertOk();

        $this->assertTrue($o->fresh()->tickets->every(fn ($t) => $t->status === 'ready'));
    }

    public function test_barcode_lookup_finds_known_items_and_refuses_unknown_ones(): void
    {
        $h = $this->owner();
        $p = $this->product('Banku');

        $this->getJson("/api/dashboard/products/barcode/{$p->barcode}", $h)->assertOk()->assertJsonPath('data.name', 'Banku');
        $this->getJson('/api/dashboard/products/barcode/9999999999999', $h)->assertNotFound();
    }

    public function test_barcodes_are_unique_per_business_and_stations_are_validated(): void
    {
        $h = $this->owner();
        $taken = $this->product('Banku')->barcode;

        $this->postJson('/api/dashboard/products', ['name' => 'Copy', 'price' => 5, 'barcode' => $taken], $h)->assertUnprocessable()->assertJsonValidationErrors('barcode');
        $this->postJson('/api/dashboard/products', ['name' => 'Odd', 'price' => 5, 'station' => 'bakery'], $h)->assertUnprocessable()->assertJsonValidationErrors('station');
        $this->postJson('/api/dashboard/products', ['name' => 'Fresh', 'price' => 5, 'barcode' => '123456789', 'station' => 'grill'], $h)->assertCreated();
        // Updating a product with its own barcode is fine.
        $this->putJson('/api/dashboard/products/'.$this->product('Banku')->id, ['barcode' => $taken, 'price' => 41], $h)->assertOk();
    }
}
