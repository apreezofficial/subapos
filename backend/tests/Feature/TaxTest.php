<?php

namespace Tests\Feature;

use App\Models\CheckoutIntent;
use App\Models\Order;

/** PRD section 8: configurable, effective-dated tax with inclusive and exclusive rules, snapshotted on every order. */
class TaxTest extends ApiTestCase
{
    private function rule(array $body, ?array $h = null)
    {
        return $this->postJson('/api/dashboard/tax-rules', $body, $h ?? $this->owner());
    }

    public function test_without_a_rule_nothing_changes(): void
    {
        $id = $this->intent($this->items('Banku'))->assertSuccessful()->json('intent.public_id');
        $i = CheckoutIntent::where('public_id', $id)->firstOrFail();
        $this->assertSame(4000, (int) $i->total_minor);
        $this->assertSame(0, (int) $i->tax_minor);
    }

    public function test_an_exclusive_rule_is_added_on_top_after_discounts_and_snapshotted(): void
    {
        $this->rule(['name' => 'Sales tax', 'rate_bps' => 1500, 'inclusive' => false, 'effective_from' => now()->subDay()->toDateString()])->assertCreated();

        $this->paid($this->items('Banku')); // GH₵40.00
        $order = Order::firstOrFail();
        $this->assertSame(4600, (int) $order->total_minor); // 4000 + 15%
        $this->assertSame(600, (int) $order->tax_minor);
        $this->assertSame([['name' => 'Sales tax', 'rate_bps' => 1500, 'inclusive' => false, 'amount_minor' => 600]], $order->tax_lines);

        // The X-report carries it, and a later rate change does not touch the past order.
        $this->postJson('/api/dashboard/shift/open', ['float_minor' => 0], $this->owner())->assertCreated();
        $this->getJson('/api/dashboard/reports/x', $this->owner())->assertOk()->assertJsonPath('tax_minor', 600)->assertJsonPath('tax_note', null);
        $id = \App\Models\TaxRule::firstOrFail()->id;
        $this->putJson("/api/dashboard/tax-rules/$id", ['effective_to' => now()->toDateString()], $this->owner())->assertOk();
        $this->assertSame(600, (int) $order->fresh()->tax_minor);
    }

    public function test_an_inclusive_rule_finds_the_tax_inside_the_price_without_raising_it(): void
    {
        $this->rule(['name' => 'VAT', 'rate_bps' => 1500, 'inclusive' => true, 'effective_from' => now()->toDateString()])->assertCreated();

        $this->paid($this->items('Banku'));
        $order = Order::firstOrFail();
        $this->assertSame(4000, (int) $order->total_minor);
        $this->assertSame((int) round(4000 * 1500 / 11500), (int) $order->tax_minor); // 522
    }

    public function test_rules_apply_only_inside_their_dates_and_several_rules_add_up(): void
    {
        $this->rule(['name' => 'Future', 'rate_bps' => 1000, 'inclusive' => false, 'effective_from' => now()->addDay()->toDateString()])->assertCreated();
        $this->rule(['name' => 'Old', 'rate_bps' => 1000, 'inclusive' => false, 'effective_from' => now()->subDays(10)->toDateString(), 'effective_to' => now()->subDays(2)->toDateString()])->assertCreated();
        $a = $this->intent($this->items('Banku'))->json('intent.public_id');
        $this->assertSame(4000, (int) CheckoutIntent::where('public_id', $a)->value('total_minor'));

        $this->rule(['name' => 'Levy A', 'rate_bps' => 250, 'inclusive' => false, 'effective_from' => now()->toDateString()])->assertCreated();
        $this->rule(['name' => 'Levy B', 'rate_bps' => 1500, 'inclusive' => true, 'effective_from' => now()->toDateString()])->assertCreated();
        $b = CheckoutIntent::where('public_id', $this->intent($this->items('Banku'))->json('intent.public_id'))->firstOrFail();
        $this->assertSame(4100, (int) $b->total_minor); // only Levy A is added: 4000 + 100
        $this->assertSame(100 + 522, (int) $b->tax_minor);
        $this->assertCount(2, $b->tax_lines);
    }

    public function test_discounts_come_off_before_tax(): void
    {
        $this->rule(['name' => 'Sales tax', 'rate_bps' => 1000, 'inclusive' => false, 'effective_from' => now()->toDateString()])->assertCreated();
        $owner = $this->owner();
        $this->postJson('/api/dashboard/shift/open', ['float_minor' => 0], $owner)->assertCreated();
        $this->app['auth']->forgetGuards();
        $res = $this->postJson('/api/dashboard/orders', ['method' => 'cash', 'items' => $this->items('Banku'), 'discount' => ['type' => 'percent', 'value' => 10, 'reason' => 'Regular']], $owner)->assertCreated();
        $this->assertSame(3600 + 360, (int) $res->json('data.total_minor')); // 4000 - 10% = 3600, plus 10% of that
        $this->assertSame(360, (int) $res->json('data.tax_minor'));
    }

    public function test_who_may_set_and_read_rules(): void
    {
        $body = ['name' => 'VAT', 'rate_bps' => 1500, 'inclusive' => true, 'effective_from' => now()->toDateString()];
        foreach (['cashier@pastapos.test', 'kitchen@pastapos.test', 'accountant@pastapos.test'] as $email) {
            $this->app['auth']->forgetGuards();
            $this->assertSame(403, $this->rule($body, $this->login($email))->status(), $email);
        }
        $this->rule($body)->assertCreated();
        $this->app['auth']->forgetGuards();
        $this->getJson('/api/dashboard/tax-rules', $this->login('accountant@pastapos.test'))->assertOk()->assertJsonCount(1, 'data');
        $this->app['auth']->forgetGuards();
        $this->getJson('/api/dashboard/tax-rules', $this->login('cashier@pastapos.test'))->assertForbidden();

        $this->rule(['rate_bps' => 99999] + $body)->assertUnprocessable();
    }
}
