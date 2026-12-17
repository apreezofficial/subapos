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
        User::create(['name' => 'W', 'email' => 'w3@pastapos.test', 'password' => 'password', 'business_id' => $biz->id, 'role' => 'waiter']);
        $w = $this->login('w3@pastapos.test');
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

    private function row(array $o = []): array
    {
        return array_merge(['label' => 'A1', 'zone' => 'Indoor', 'capacity' => 4, 'x' => 100, 'y' => 100, 'w' => 100, 'h' => 100, 'shape' => 'square'], $o);
    }

    private function planOf(array $h): array
    {
        return $this->getJson('/api/dashboard/floor-plan', $h)->assertOk()->json();
    }

    public function test_a_drawn_floor_plan_saves_positions_shapes_new_tables_and_decor(): void
    {
        $h = $this->owner();
        $plan = $this->planOf($h);
        $this->assertSame(['width' => 1000, 'height' => 640], $plan['canvas']);

        $tables = collect($plan['tables'])->map(fn ($t) => ['id' => $t['id'], 'label' => $t['label'], 'zone' => $t['zone'], 'capacity' => $t['capacity'], 'x' => 50, 'y' => 60, 'w' => 120, 'h' => 120, 'shape' => 'round'])->all();
        $tables[] = $this->row(['label' => 'Bar 1', 'zone' => 'Bar', 'shape' => 'wide', 'w' => 200, 'h' => 80]);
        $decor = [['id' => 'd1', 'kind' => 'kitchen', 'label' => 'Kitchen', 'x' => 700, 'y' => 20, 'w' => 280, 'h' => 160]];

        $saved = $this->putJson('/api/dashboard/floor-plan', ['tables' => $tables, 'decor' => $decor], $h)->assertOk()->json();
        $this->assertCount(9, $saved['tables']);
        $this->assertSame($decor, $saved['decor']);
        $first = collect($saved['tables'])->firstWhere('id', $plan['tables'][0]['id']);
        $this->assertSame(['round', 50, 60], [$first['shape'], $first['x'], $first['y']]);
        $this->assertSame('available', $first['state'], 'drawing never changes the live state');
    }

    public function test_tables_left_out_are_removed_but_never_one_that_is_in_use(): void
    {
        $h = $this->owner();
        $busy = $this->table('3');
        $busy->update(['state' => 'occupied']);
        $keep = fn (string $skip) => collect($this->planOf($h)['tables'])->reject(fn ($t) => $t['label'] === $skip)->map(fn ($t) => $this->row(['id' => $t['id'], 'label' => $t['label']]) )->values()->all();

        $this->putJson('/api/dashboard/floor-plan', ['tables' => $keep('3'), 'decor' => []], $h)->assertStatus(409)->assertJsonPath('message', "Table 3 is occupied right now, so it can't be removed yet.");
        $this->assertDatabaseHas('floor_tables', ['id' => $busy->id]);

        $this->putJson('/api/dashboard/floor-plan', ['tables' => $keep('5'), 'decor' => []], $h)->assertOk();
        $this->assertDatabaseMissing('floor_tables', ['label' => '5']);
    }

    public function test_two_tables_can_swap_labels_in_one_save_but_duplicates_are_refused(): void
    {
        $h = $this->owner();
        [$a, $b] = [$this->table('1'), $this->table('2')];
        $rest = collect($this->planOf($h)['tables'])->reject(fn ($t) => in_array($t['label'], ['1', '2']))->map(fn ($t) => $this->row(['id' => $t['id'], 'label' => $t['label']]))->values()->all();

        $this->putJson('/api/dashboard/floor-plan', ['tables' => [...$rest, $this->row(['id' => $a->id, 'label' => '2']), $this->row(['id' => $b->id, 'label' => '1'])], 'decor' => []], $h)->assertOk();
        $this->assertSame('2', $a->fresh()->label);
        $this->assertSame('1', $b->fresh()->label);

        $this->putJson('/api/dashboard/floor-plan', ['tables' => [$this->row(['label' => 'X']), $this->row(['label' => 'X'])], 'decor' => []], $h)->assertUnprocessable();
    }

    public function test_only_managers_can_redraw_and_nothing_out_of_bounds_is_accepted(): void
    {
        $this->putJson('/api/dashboard/floor-plan', ['tables' => [], 'decor' => []], $this->login('cashier@pastapos.test'))->assertForbidden();
        $h = $this->owner();
        $this->putJson('/api/dashboard/floor-plan', ['tables' => [$this->row(['x' => 5000])], 'decor' => []], $h)->assertUnprocessable();
        $this->putJson('/api/dashboard/floor-plan', ['tables' => [$this->row(['shape' => 'triangle'])], 'decor' => []], $h)->assertUnprocessable();
        $this->putJson('/api/dashboard/floor-plan', ['tables' => [], 'decor' => [['id' => 'z', 'kind' => 'bomb', 'x' => 1, 'y' => 1, 'w' => 20, 'h' => 20]]], $h)->assertUnprocessable();
        $this->getJson('/api/dashboard/floor-plan', $this->login('kitchen@pastapos.test'))->assertOk();
    }
}
