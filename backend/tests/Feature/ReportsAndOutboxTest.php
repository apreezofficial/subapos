<?php

namespace Tests\Feature;

use App\Events\OutboxEventPublished;
use App\Models\OutboxEvent;
use App\Models\Shift;
use Illuminate\Support\Facades\Event;

/** REP-11 (X-report), the outbox publisher, and CORS. */
class ReportsAndOutboxTest extends ApiTestCase
{
    public function test_x_report_reconciles_with_sales_refunds_and_the_drawer_and_never_closes_the_shift(): void
    {
        $h = $this->owner();
        $this->postJson('/api/dashboard/shift/open', ['float_minor' => 10000], $h)->assertCreated();

        // GH₵240 cash, then a card sale paid through the gateway, then a partial cash refund.
        $cash = $this->postJson('/api/dashboard/orders', ['method' => 'cash', 'items' => [
            ['product_id' => $this->product('1/4 Fried Chicken')->id, 'quantity' => 1], ['product_id' => $this->product('Assorted Meat Noodles')->id, 'quantity' => 1],
        ]], $h)->assertCreated()->json('data');
        $this->paid($this->items('Beef Stew', 2)); // GH₵120 by mobile money
        $this->postJson("/api/dashboard/orders/{$cash['id']}/refund", ['reason' => 'Cold', 'amount_minor' => 4000], $h)->assertOk();

        $x1 = $this->getJson('/api/dashboard/reports/x', $h)->assertOk()->json();
        $x2 = $this->getJson('/api/dashboard/reports/x', $h)->json();

        $this->assertSame(36000, $x1['gross_minor']);
        $this->assertSame(0, $x1['discounts_minor']);
        $this->assertSame(4000, $x1['refunds_minor']);
        $this->assertSame(32000, $x1['net_minor']);
        $this->assertSame(['cash' => 20000, 'momo' => 12000, 'card' => 0], $x1['by_method_minor']);
        $this->assertSame($x1['net_minor'], array_sum($x1['by_method_minor']), 'method totals reconcile to net sales');
        $this->assertSame(2, $x1['transactions']);
        // float 10000 + cash sales 24000 - cash refund 4000
        $this->assertSame(30000, $x1['drawer']['expected_minor']);

        $this->assertSame($x1['net_minor'], $x2['net_minor'], 'running it twice changes nothing');
        $this->assertNull(Shift::firstOrFail()->closed_at, 'an X-report must not close the shift');
        $this->assertDatabaseHas('audit_logs', ['action' => 'report.x']);
    }

    public function test_x_report_is_restricted_to_finance_roles(): void
    {
        $biz = \App\Models\Business::where('slug', 'a-plus-restaurant')->first();
        \App\Models\User::create(['name' => 'K', 'email' => 'k@pastapos.test', 'password' => 'password', 'business_id' => $biz->id, 'role' => 'kitchen']);

        $this->getJson('/api/dashboard/reports/x', $this->login('k@pastapos.test'))->assertForbidden();
    }

    public function test_outbox_publishes_each_paid_order_once(): void
    {
        config(['payments.publish_outbox_inline' => false]);
        $this->paid($this->items('Banku'));
        $this->assertSame(1, OutboxEvent::whereNull('published_at')->count());
        Event::fake([OutboxEventPublished::class]);

        $this->artisan('outbox:publish')->expectsOutputToContain('published 1, failed 0')->assertSuccessful();
        $this->artisan('outbox:publish')->expectsOutputToContain('published 0, failed 0')->assertSuccessful();

        Event::assertDispatchedTimes(OutboxEventPublished::class, 1);
        $this->assertSame(0, OutboxEvent::whereNull('published_at')->count());
    }

    public function test_a_failing_listener_leaves_the_event_to_be_retried(): void
    {
        config(['payments.publish_outbox_inline' => false]);
        $this->paid($this->items('Banku'));
        $fail = true;
        Event::listen(OutboxEventPublished::class, function () use (&$fail) {
            if ($fail) throw new \RuntimeException('kitchen display is down');
        });

        $this->artisan('outbox:publish')->expectsOutputToContain('published 0, failed 1')->assertFailed();
        $this->assertSame(1, OutboxEvent::whereNull('published_at')->count(), 'not lost');

        $fail = false;
        $this->artisan('outbox:publish')->expectsOutputToContain('published 1, failed 0')->assertSuccessful();
        $this->assertSame(0, OutboxEvent::whereNull('published_at')->count());
    }

    public function test_cors_allows_the_configured_front_end_only(): void
    {
        $preflight = fn (string $origin) => $this->call('OPTIONS', '/api/health', [], [], [], [
            'HTTP_ORIGIN' => $origin, 'HTTP_ACCESS_CONTROL_REQUEST_METHOD' => 'GET', 'HTTP_ACCESS_CONTROL_REQUEST_HEADERS' => 'authorization',
        ]);

        $this->assertSame('http://localhost:3000', $preflight('http://localhost:3000')->headers->get('Access-Control-Allow-Origin'));

        // With one allowed origin the header always names that origin, so a browser on any other site rejects the response.
        $other = $preflight('https://evil.example')->headers->get('Access-Control-Allow-Origin');
        $this->assertNotSame('https://evil.example', $other, 'another origin must never be echoed back');
        $this->assertNotSame('*', $other, 'never a wildcard');
    }

    public function test_a_paid_order_is_published_straight_away_without_waiting_for_the_scheduler(): void
    {
        Event::fake([OutboxEventPublished::class]);
        $this->paid($this->items('Banku'));

        Event::assertDispatchedTimes(OutboxEventPublished::class, 1);
        $this->assertSame(0, OutboxEvent::whereNull('published_at')->count());
    }
}
