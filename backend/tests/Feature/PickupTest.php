<?php

namespace Tests\Feature;

use App\Models\FloorTable;
use App\Models\Order;

/** PICK-11: collection code handover and the anonymous now-serving feed. */
class PickupTest extends ApiTestCase
{
    private function readyOrder(array $extra = []): Order
    {
        $this->paid($this->items('Banku'), $extra);
        $o = Order::firstOrFail();
        $h = $this->owner();
        $this->patchJson("/api/dashboard/orders/{$o->id}/status", ['status' => 'ready'], $h)->assertOk();
        return $o->fresh();
    }

    public function test_handover_needs_the_right_code_and_cannot_happen_twice(): void
    {
        $o = $this->readyOrder();
        $url = "/api/dashboard/orders/{$o->id}/handover";
        $h = $this->owner();

        $this->postJson($url, ['code' => '0000'], $h)->assertForbidden();
        $this->assertSame('ready', $o->fresh()->status);

        $this->postJson($url, ['code' => $o->collection_code], $h)->assertOk()->assertJsonPath('data.status', 'picked_up');
        $this->assertNotNull($o->fresh()->handed_over_at);
        $this->assertNotNull($o->fresh()->handed_over_by);
        $this->postJson($url, ['code' => $o->collection_code], $h)->assertStatus(409);
        $this->assertDatabaseHas('audit_logs', ['action' => 'handover.bad_code']);
        $this->assertDatabaseHas('audit_logs', ['action' => 'handover']);
    }

    public function test_an_order_that_is_not_ready_cannot_be_handed_over(): void
    {
        $this->paid($this->items('Banku'));
        $o = Order::firstOrFail();

        $this->postJson("/api/dashboard/orders/{$o->id}/handover", ['code' => $o->collection_code], $this->owner())->assertStatus(409);
    }

    public function test_handover_moves_the_table_to_cleaning(): void
    {
        $h = $this->owner();
        $this->postJson('/api/dashboard/shift/open', ['float_minor' => 0], $h)->assertCreated();
        $this->postJson('/api/dashboard/orders', ['kind' => 'dine_in', 'table_label' => '3', 'method' => 'cash', 'items' => $this->items('Banku')], $h)->assertCreated();
        $o = Order::firstOrFail();
        $this->patchJson("/api/dashboard/orders/{$o->id}/status", ['status' => 'ready'], $h);
        $this->assertSame('occupied', FloorTable::where('label', '3')->value('state'));

        $this->postJson("/api/dashboard/orders/{$o->id}/handover", ['code' => $o->collection_code], $h)->assertOk();

        $this->assertSame('cleaning', FloorTable::where('label', '3')->value('state'));
    }

    public function test_now_serving_exposes_only_call_numbers(): void
    {
        $this->paid($this->items('Banku'), ['customer_name' => 'Secret Person', 'customer_phone' => '0249998888']);
        $first = Order::firstOrFail();
        $this->paid($this->items('Beef Stew'), ['customer_name' => 'Other Person', 'customer_phone' => '0247776666']);
        $this->patchJson("/api/dashboard/orders/{$first->id}/status", ['status' => 'ready'], $this->owner())->assertOk();

        $res = $this->getJson('/api/stores/a-plus-restaurant/now-serving')->assertOk();

        $this->assertSame([$first->tag], $res->json('ready'));
        $this->assertCount(1, $res->json('preparing'));
        $this->assertEqualsCanonicalizing(['ready', 'preparing'], array_keys($res->json()));
        foreach (['Secret', 'Other Person', '0249998888', 'Banku', 'ORD-'] as $leak) {
            $this->assertStringNotContainsString($leak, $res->getContent(), "now-serving must not leak: $leak");
        }
    }

    public function test_staff_can_set_a_call_number_otherwise_one_is_generated(): void
    {
        $h = $this->owner();
        $this->postJson('/api/dashboard/shift/open', ['float_minor' => 0], $h)->assertCreated();

        $custom = $this->postJson('/api/dashboard/orders', ['method' => 'cash', 'tag' => '45', 'items' => $this->items('Banku')], $h)->assertCreated();
        $auto = $this->postJson('/api/dashboard/orders', ['method' => 'cash', 'items' => $this->items('Banku')], $h)->assertCreated();

        $this->assertSame('45', $custom->json('data.tag'));
        $this->assertMatchesRegularExpression('/^\d{3}$/', $auto->json('data.tag'));
    }

    public function test_customer_sees_their_call_number_and_collection_code_only_when_ready(): void
    {
        $id = $this->paid($this->items('Banku'));
        $o = Order::firstOrFail();

        $this->getJson("/api/checkouts/$id")->assertJsonPath('order.tag', $o->tag)->assertJsonPath('order.collection_code', null);
        $this->patchJson("/api/dashboard/orders/{$o->id}/status", ['status' => 'ready'], $this->owner())->assertOk();
        $this->getJson("/api/checkouts/$id")->assertJsonPath('order.collection_code', $o->collection_code);
    }
}
