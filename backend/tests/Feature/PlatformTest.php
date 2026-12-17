<?php

namespace Tests\Feature;

use App\Models\BillingInvoice;
use App\Models\Business;
use App\Models\Order;
use App\Models\User;

/** PRD section 6 and SAA-01: the platform administrator runs tenants and plans, suspension stops new orders only, and tenants stay private. */
class PlatformTest extends ApiTestCase
{
    private function admin(): array
    {
        return $this->login('admin@pastapos.test');
    }

    private function biz(): Business
    {
        return Business::where('slug', 'a-plus-restaurant')->firstOrFail();
    }

    private function as(array $h): array
    {
        $this->app['auth']->forgetGuards();

        return $h;
    }

    public function test_only_the_platform_administrator_gets_in_and_they_cannot_open_a_restaurant(): void
    {
        $this->getJson('/api/platform/tenants')->assertUnauthorized();
        foreach (['demo@pastapos.test', 'cashier@pastapos.test', 'accountant@pastapos.test'] as $email) {
            $this->assertSame(403, $this->getJson('/api/platform/tenants', $this->as($this->login($email)))->status(), $email);
        }
        $this->getJson('/api/platform/tenants', $this->as($this->admin()))->assertOk()->assertJsonPath('data.0.slug', 'a-plus-restaurant');

        // The administrator belongs to no business: every restaurant screen refuses them, so no orders or customers leak.
        foreach (['/orders', '/products', '/staff', '/payments', '/reports/x', '/stats/today'] as $path) {
            $this->assertSame(403, $this->getJson("/api/dashboard$path", $this->as($this->admin()))->status(), "GET $path");
        }
    }

    public function test_the_tenant_list_shows_totals_and_never_customer_data(): void
    {
        $this->paid($this->items('Banku'));
        $res = $this->getJson('/api/platform/tenants', $this->admin())->assertOk();
        $row = $res->json('data.0');

        $this->assertSame(1, $row['orders_30d']);
        $this->assertGreaterThan(0, $row['sales_30d_minor']);
        $this->assertSame('enterprise', $row['plan_key']);
        $this->assertStringNotContainsString('Ama', $res->getContent());
        $this->assertStringNotContainsString('0240000000', $res->getContent());

        $detail = $this->getJson('/api/platform/tenants/'.$this->biz()->id, $this->as($this->admin()))->assertOk();
        $this->assertSame('demo@pastapos.test', $detail->json('tenant.owner.email'));
        $this->assertStringNotContainsString('Banku', $detail->getContent());
    }

    public function test_suspension_stops_new_orders_but_keeps_existing_paid_orders_working(): void
    {
        $id = $this->biz()->id;
        $this->paid($this->items('Banku'));
        $order = Order::firstOrFail();
        [, $txn] = $this->checkout($this->items('Banku')); // payment started before the suspension, finished after it

        $this->postJson("/api/platform/tenants/$id/suspend", [], $this->as($this->admin()))->assertUnprocessable(); // a reason is required
        $this->postJson("/api/platform/tenants/$id/suspend", ['reason' => 'Unpaid invoice'], $this->as($this->admin()))->assertOk()->assertJsonPath('tenant.status', 'suspended')->assertJsonPath('tenant.accepting_orders', false);
        $this->postJson("/api/platform/tenants/$id/suspend", ['reason' => 'again'], $this->as($this->admin()))->assertStatus(409);

        // New orders are refused: online and at the terminal.
        $this->intent($this->items('Banku'))->assertForbidden();
        $this->assertFalse($this->getJson('/api/stores/a-plus-restaurant')->assertOk()->json('store.accepting_orders'));
        $owner = $this->as($this->owner());
        $this->postJson('/api/dashboard/shift/open', ['float_minor' => 0], $owner)->assertCreated();
        $this->postJson('/api/dashboard/orders', ['method' => 'cash', 'items' => $this->items('Banku')], $this->as($this->owner()))->assertForbidden();

        // What exists keeps working: the kitchen, handover, refunds, reports and the payment already in flight.
        $this->patchJson("/api/dashboard/orders/{$order->id}/status", ['status' => 'ready'], $this->as($this->owner()))->assertOk();
        $this->postJson("/api/dashboard/orders/{$order->id}/handover", ['code' => $order->fresh()->collection_code], $this->as($this->owner()))->assertOk();
        $this->getJson('/api/dashboard/reports/x', $this->as($this->owner()))->assertOk();
        $this->getJson('/api/dashboard/orders', $this->as($this->owner()))->assertOk();
        $this->gateway($txn, 'approve')->assertOk();
        $this->assertSame(2, Order::count());

        // Reactivating brings ordering back.
        $this->postJson("/api/platform/tenants/$id/reactivate", [], $this->as($this->admin()))->assertOk()->assertJsonPath('tenant.status', 'active');
        $this->intent($this->items('Banku'))->assertSuccessful();
        $this->assertDatabaseHas('audit_logs', ['action' => 'platform.suspend']);
        $this->assertDatabaseHas('audit_logs', ['action' => 'platform.reactivate']);
    }

    public function test_an_expired_trial_stops_orders_after_the_grace_period(): void
    {
        $b = $this->biz();
        $b->update(['status' => 'trial', 'trial_ends_at' => now()->addDay()]);
        $this->intent($this->items('Banku'))->assertSuccessful();

        $this->travel(5)->days(); // trial over, inside the 7 day grace
        $this->intent($this->items('Banku'))->assertSuccessful();

        $this->travel(5)->days(); // past the grace
        $this->intent($this->items('Banku'))->assertForbidden();
        $this->travelBack();
    }

    public function test_plans_subscriptions_and_branch_limits(): void
    {
        $id = $this->biz()->id;
        $a = $this->admin();
        $this->assertCount(3, $this->getJson('/api/platform/plans', $a)->assertOk()->json('data'));

        $this->putJson('/api/platform/tenants/'.$id.'/subscription', ['plan_key' => 'nope'], $this->as($a))->assertUnprocessable();
        $this->putJson('/api/platform/tenants/'.$id.'/subscription', ['status' => 'suspended'], $this->as($a))->assertUnprocessable(); // suspending has its own call

        // A Starter plan allows one branch; the main branch already uses it.
        $this->putJson('/api/platform/tenants/'.$id.'/subscription', ['plan_key' => 'starter', 'plan' => 'monthly'], $this->as($a))->assertOk()->assertJsonPath('tenant.plan_key', 'starter');
        $this->postJson('/api/dashboard/branches', ['name' => 'East Legon'], $this->as($this->owner()))->assertForbidden();

        $this->putJson('/api/platform/tenants/'.$id.'/subscription', ['plan_key' => 'enterprise'], $this->as($a))->assertOk();
        $this->postJson('/api/dashboard/branches', ['name' => 'East Legon'], $this->as($this->owner()))->assertCreated();

        // Pricing is set by the product owner later; the plan keeps no price until then.
        $plan = \App\Models\Plan::where('key', 'growth')->firstOrFail();
        $this->assertNull($plan->price_monthly_minor);
        $this->putJson("/api/platform/plans/{$plan->id}", ['price_monthly_minor' => 30000], $this->as($a))->assertOk()->assertJsonPath('data.price_monthly_minor', 30000);
        $this->assertDatabaseHas('audit_logs', ['action' => 'platform.subscription']);
    }

    public function test_invoices_are_paid_once_and_paying_clears_past_due(): void
    {
        $b = $this->biz();
        $a = $this->admin();
        $b->update(['status' => 'past_due']);

        $inv = $this->postJson("/api/platform/tenants/{$b->id}/invoices", ['amount_minor' => 30000, 'period_start' => '2026-12-01', 'period_end' => '2026-12-31', 'due_at' => '2026-12-10'], $this->as($a))->assertCreated()->json('data');
        $this->assertStringStartsWith('INV-', $inv['reference']);
        $this->postJson("/api/platform/tenants/{$b->id}/invoices", ['amount_minor' => 0], $this->as($a))->assertUnprocessable();

        $this->assertSame(1, $this->getJson('/api/platform/health', $this->as($a))->assertOk()->json('overdue_invoices'));
        $this->postJson("/api/platform/invoices/{$inv['id']}/paid", [], $this->as($a))->assertOk()->assertJsonPath('data.status', 'paid');
        $this->postJson("/api/platform/invoices/{$inv['id']}/paid", [], $this->as($a))->assertStatus(409);
        $this->postJson("/api/platform/invoices/{$inv['id']}/void", [], $this->as($a))->assertStatus(409);
        $this->assertSame('active', $b->fresh()->status);
        $this->assertSame(0, $this->getJson('/api/platform/health', $this->as($a))->json('overdue_invoices'));
        $this->assertSame(1, BillingInvoice::where('status', 'paid')->count());

        $this->getJson('/api/platform/audit', $this->as($a))->assertOk()->assertJsonFragment(['action' => 'platform.invoice_paid']);
    }

    public function test_the_platform_admin_command_needs_a_long_password(): void
    {
        $this->artisan('platform:admin', ['email' => 'boss@ggs.test', '--password' => 'short'])->assertFailed();
        $this->artisan('platform:admin', ['email' => 'boss@ggs.test', '--password' => 'a-long-enough-password'])->assertSuccessful();
        $u = User::where('email', 'boss@ggs.test')->firstOrFail();
        $this->assertSame('platform', $u->role);
        $this->assertNull($u->business_id);
        $this->login('boss@ggs.test', 'a-long-enough-password');
    }
}
