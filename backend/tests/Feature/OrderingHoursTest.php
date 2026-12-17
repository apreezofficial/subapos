<?php

namespace Tests\Feature;

use App\Models\Business;
use Illuminate\Support\Carbon;

/** PRD WEB-11 / WEB-12 / ORD-02: opening hours, holiday closures, pausing, the busy cap, and theme drafts with restore. */
class OrderingHoursTest extends ApiTestCase
{
    private function hours(array $body, ?array $h = null)
    {
        return $this->putJson('/api/dashboard/ordering', $body, $h ?? $this->owner());
    }

    private function storeState(): array
    {
        return $this->getJson('/api/stores/a-plus-restaurant')->assertOk()->json('store');
    }

    public function test_a_closed_branch_cannot_take_an_online_order_and_the_menu_says_why(): void
    {
        $week = ['mon' => [['open' => '08:00', 'close' => '21:00']], 'tue' => [['open' => '08:00', 'close' => '21:00']]];
        $this->hours(['opening_hours' => $week])->assertOk();

        $this->travelTo(Carbon::parse('2026-12-14 10:00:00', 'UTC')); // Monday morning
        $this->intent($this->items('Banku'))->assertSuccessful();
        $this->assertTrue($this->storeState()['accepting_orders']);

        $this->travelTo(Carbon::parse('2026-12-14 22:30:00', 'UTC')); // after closing
        $this->intent($this->items('Banku'))->assertForbidden()->assertJsonPath('message', 'We are closed right now. Check our opening hours and come back then.');
        $s = $this->storeState();
        $this->assertFalse($s['accepting_orders']);
        $this->assertSame('closed', $s['ordering_reason']);
        $this->assertSame($week, $s['hours']);

        $this->travelTo(Carbon::parse('2026-12-16 10:00:00', 'UTC')); // Wednesday: no hours set, so closed
        $this->intent($this->items('Banku'))->assertForbidden();
        $this->travelBack();
    }

    public function test_holidays_override_the_weekday_and_hours_use_the_restaurants_time_zone(): void
    {
        $week = ['mon' => [['open' => '08:00', 'close' => '21:00']], 'holidays' => ['2026-12-14' => []]];
        $this->hours(['opening_hours' => $week])->assertOk();
        $this->travelTo(Carbon::parse('2026-12-14 10:00:00', 'UTC'));
        $this->intent($this->items('Banku'))->assertForbidden(); // closed for the holiday

        $this->hours(['opening_hours' => ['holidays' => ['2026-12-14' => [['open' => '12:00', 'close' => '15:00']]]]], $this->as($this->owner()))->assertOk();
        $this->travelTo(Carbon::parse('2026-12-14 13:00:00', 'UTC'));
        $this->intent($this->items('Banku'))->assertSuccessful(); // special hours

        // The same instant is a different local time elsewhere: 13:00 UTC is 22:00 in Tokyo, which is after closing there.
        $this->hours(['timezone' => 'Asia/Tokyo'], $this->as($this->owner()))->assertOk();
        $this->intent($this->items('Banku'))->assertForbidden();
        $this->travelBack();
    }

    private function as(array $h): array { $this->app['auth']->forgetGuards(); return $h; }

    public function test_pausing_and_the_busy_cap_stop_online_orders_but_not_the_terminal(): void
    {
        $owner = $this->owner();
        $this->hours(['orders_paused' => true], $owner)->assertOk()->assertJsonPath('state.reason', 'paused');
        $this->intent($this->items('Banku'))->assertForbidden();
        $this->assertSame('paused', $this->storeState()['ordering_reason']);

        // Staff can still sell at the terminal while online orders are paused.
        $this->postJson('/api/dashboard/shift/open', ['float_minor' => 0], $this->as($owner))->assertCreated();
        $this->postJson('/api/dashboard/orders', ['method' => 'cash', 'items' => $this->items('Banku')], $this->as($owner))->assertCreated();

        $this->hours(['orders_paused' => false, 'max_active_orders' => 1], $this->as($owner))->assertOk();
        $this->intent($this->items('Banku'))->assertForbidden()->assertJsonPath('message', 'The kitchen is very busy right now. Please try again in a few minutes.');
        $this->assertSame('busy', $this->storeState()['ordering_reason']);

        $order = \App\Models\Order::firstOrFail();
        $this->patchJson("/api/dashboard/orders/{$order->id}/status", ['status' => 'ready'], $this->as($owner))->assertOk(); // no longer in the queue
        $this->intent($this->items('Banku'))->assertSuccessful();
    }

    public function test_hours_are_validated_and_only_managers_set_them(): void
    {
        foreach ([
            ['opening_hours' => ['mon' => [['open' => '21:00', 'close' => '08:00']]]],
            ['opening_hours' => ['mon' => [['open' => '8am', 'close' => '9pm']]]],
            ['opening_hours' => ['funday' => []]],
            ['opening_hours' => ['holidays' => ['tomorrow' => []]]],
            ['timezone' => 'Mars/Base'], ['prep_minutes' => 0],
        ] as $bad) {
            $this->assertSame(422, $this->hours($bad, $this->as($this->owner()))->status(), json_encode($bad));
        }
        foreach (['cashier@pastapos.test', 'accountant@pastapos.test'] as $email) {
            $this->assertSame(403, $this->hours(['orders_paused' => true], $this->as($this->login($email)))->status(), $email);
        }
        $this->hours(['opening_hours' => null, 'prep_minutes' => 35], $this->as($this->owner()))->assertOk()->assertJsonPath('prep_minutes', 35);
        $this->assertSame(35, $this->storeState()['prep_minutes']);
        $this->assertSame(35, Business::firstOrFail()->prep_minutes);
    }

    public function test_theme_changes_stay_a_draft_until_published_and_an_old_theme_can_be_restored(): void
    {
        $o = $this->owner();
        $before = $this->storeState()['primary_color'];

        $this->putJson('/api/dashboard/storefront/draft', ['primary_color' => '#112233', 'heading_font' => 'serif'], $o)->assertOk()->assertJsonPath('draft.primary_color', '#112233');
        $this->assertSame($before, $this->storeState()['primary_color']); // the live page did not change
        $this->putJson('/api/dashboard/storefront/draft', ['primary_color' => 'red'], $this->as($o))->assertUnprocessable();

        $t = $this->getJson('/api/dashboard/storefront/theme', $this->as($o))->assertOk();
        $this->assertSame('#112233', $t->json('draft.primary_color'));
        $this->assertSame($before, $t->json('live.primary_color'));

        $this->postJson('/api/dashboard/storefront/publish', [], $this->as($o))->assertOk()->assertJsonPath('live.primary_color', '#112233');
        $this->assertSame('#112233', $this->storeState()['primary_color']);
        $this->postJson('/api/dashboard/storefront/publish', [], $this->as($o))->assertStatus(409); // nothing left to publish

        $this->putJson('/api/dashboard/storefront/draft', ['primary_color' => '#445566'], $this->as($o))->assertOk();
        $this->postJson('/api/dashboard/storefront/publish', [], $this->as($o))->assertOk();
        $revs = $this->getJson('/api/dashboard/storefront/theme', $this->as($o))->json('revisions');
        $this->assertCount(2, $revs);

        $first = collect($revs)->first(fn ($r) => $r['snapshot']['primary_color'] === '#112233');
        $this->postJson("/api/dashboard/storefront/restore/{$first['id']}", [], $this->as($o))->assertOk()->assertJsonPath('live.primary_color', '#112233');
        $this->assertSame('#112233', $this->storeState()['primary_color']);
        $this->assertCount(3, $this->getJson('/api/dashboard/storefront/theme', $this->as($o))->json('revisions')); // the restore is recorded too

        $this->putJson('/api/dashboard/storefront/draft', ['primary_color' => '#778899'], $this->as($o))->assertOk();
        $this->deleteJson('/api/dashboard/storefront/draft', [], $this->as($o))->assertOk();
        $this->assertNull($this->getJson('/api/dashboard/storefront/theme', $this->as($o))->json('draft'));

        $this->assertSame(403, $this->putJson('/api/dashboard/storefront/draft', ['primary_color' => '#000000'], $this->as($this->login('cashier@pastapos.test')))->status());
    }
}
