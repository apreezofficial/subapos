<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\FloorTable;
use App\Models\User;

/** TAB-11: floor states with safe concurrent changes. */
class TablesTest extends ApiTestCase
{
    private function table(string $label): FloorTable
    {
        return FloorTable::where('label', $label)->firstOrFail();
    }

    public function test_lists_the_floor_with_states(): void
    {
        $res = $this->getJson('/api/dashboard/tables', $this->owner())->assertOk();

        $this->assertCount(8, $res->json('data'));
        $this->assertSame('available', $res->json('data.0.state'));
    }

    public function test_state_change_needs_the_current_version(): void
    {
        $h = $this->owner();
        $t = $this->table('5');

        $this->putJson("/api/dashboard/tables/{$t->id}", ['state' => 'reserved', 'expected_version' => $t->version], $h)
            ->assertOk()->assertJsonPath('data.state', 'reserved')->assertJsonPath('data.version', $t->version + 1);

        // A second person still holding the old version loses, and is told what the table is now.
        $this->putJson("/api/dashboard/tables/{$t->id}", ['state' => 'occupied', 'expected_version' => $t->version], $h)
            ->assertStatus(409)->assertJsonPath('data.state', 'reserved');
        $this->assertSame('reserved', $t->fresh()->state);
    }

    public function test_invalid_state_and_cross_tenant_access_are_refused(): void
    {
        $h = $this->owner();
        $t = $this->table('1');
        $this->putJson("/api/dashboard/tables/{$t->id}", ['state' => 'haunted', 'expected_version' => $t->version], $h)->assertUnprocessable();

        $other = Business::create(['name' => 'Other', 'slug' => 'other']);
        $foreign = $other->floorTables()->create(['label' => '1']);
        $this->putJson("/api/dashboard/tables/{$foreign->id}", ['state' => 'occupied', 'expected_version' => 1], $h)->assertNotFound();
    }

    public function test_waiters_can_change_states_but_only_managers_create_tables(): void
    {
        $biz = Business::where('slug', 'a-plus-restaurant')->first();
        User::create(['name' => 'W', 'email' => 'w3@subapos.test', 'password' => 'password', 'business_id' => $biz->id, 'role' => 'waiter']);
        $w = $this->login('w3@subapos.test');
        $t = $this->table('2');

        $this->putJson("/api/dashboard/tables/{$t->id}", ['state' => 'cleaning', 'expected_version' => $t->version], $w)->assertOk();
        $this->app['auth']->forgetGuards();
        $this->postJson('/api/dashboard/tables', ['label' => '9'], $w)->assertForbidden();
        $this->app['auth']->forgetGuards();
        $this->postJson('/api/dashboard/tables', ['label' => '9', 'zone' => 'Patio'], $this->owner())->assertCreated();
        $this->app['auth']->forgetGuards();
        $this->postJson('/api/dashboard/tables', ['label' => '9'], $this->owner())->assertUnprocessable(); // duplicate label
    }

    public function test_a_paid_dine_in_order_occupies_its_table(): void
    {
        $h = $this->owner();
        $this->postJson('/api/dashboard/shift/open', ['float_minor' => 0], $h)->assertCreated();
        $t = $this->table('3');
        $this->assertSame('available', $t->state);

        $this->postJson('/api/dashboard/orders', ['kind' => 'dine_in', 'table_label' => '3', 'method' => 'cash', 'items' => $this->items('Banku')], $h)->assertCreated();

        $this->assertSame('occupied', $t->fresh()->state);
        $this->assertGreaterThan($t->version, $t->fresh()->version);
        $this->assertSame('available', $this->table('4')->state, 'other tables are untouched');
    }
}
