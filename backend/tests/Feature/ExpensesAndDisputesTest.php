<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\PaymentAttempt;
use App\Models\PaymentDispute;
use App\Models\User;

/** PRD EXP-01 (expenses) and PAY-07 (chargebacks and disputes). */
class ExpensesAndDisputesTest extends ApiTestCase
{
    private function as(array $h): array { $this->app['auth']->forgetGuards(); return $h; }

    private function category(string $name = 'Gas'): int
    {
        return $this->postJson('/api/dashboard/expense-categories', ['name' => $name], $this->as($this->owner()))->assertCreated()->json('data.id');
    }

    public function test_an_expense_waits_for_approval_is_paid_once_and_reaches_the_summary_and_export(): void
    {
        $cat = $this->category();
        $this->postJson('/api/dashboard/expense-categories', ['name' => 'Gas'], $this->as($this->owner()))->assertUnprocessable();

        // The stock officer records a bill; it is pending.
        $body = ['category_id' => $cat, 'description' => '=HYPERLINK("http://evil")', 'amount_minor' => 12000, 'incurred_on' => now()->toDateString(), 'attachment_url' => 'https://files.test/bill.pdf'];
        $id = $this->postJson('/api/dashboard/expenses', $body, $this->as($this->login('stock@pastapos.test')))->assertCreated()->assertJsonPath('data.status', 'pending')->json('data.id');
        $this->postJson("/api/dashboard/expenses/$id/pay", ['method' => 'cash'], $this->as($this->owner()))->assertStatus(409); // not approved yet
        $this->postJson('/api/dashboard/expenses', ['amount_minor' => 0] + $body, $this->as($this->login('stock@pastapos.test')))->assertUnprocessable();

        // Cashiers cannot record or read expenses; the accountant reads and records but does not approve.
        $this->assertSame(403, $this->getJson('/api/dashboard/expenses', $this->as($this->login('cashier@pastapos.test')))->status());
        $this->getJson('/api/dashboard/expenses', $this->as($this->login('accountant@pastapos.test')))->assertOk()->assertJsonPath('total_minor', 12000);
        $this->postJson("/api/dashboard/expenses/$id/decision", ['decision' => 'approved'], $this->as($this->login('accountant@pastapos.test')))->assertForbidden();

        $owner = $this->owner();
        $this->postJson("/api/dashboard/expenses/$id/decision", ['decision' => 'rejected'], $this->as($owner))->assertUnprocessable(); // a reason is needed
        $this->postJson("/api/dashboard/expenses/$id/decision", ['decision' => 'approved', 'note' => 'OK'], $this->as($owner))->assertOk()->assertJsonPath('data.status', 'approved');
        $this->postJson("/api/dashboard/expenses/$id/decision", ['decision' => 'approved'], $this->as($owner))->assertStatus(409);

        $this->postJson("/api/dashboard/expenses/$id/pay", ['method' => 'cash'], $this->as($owner))->assertOk();
        $this->assertNotNull(\App\Models\Expense::find($id)->paid_at);
        $this->postJson("/api/dashboard/expenses/$id/pay", ['method' => 'cash'], $this->as($owner))->assertStatus(409);

        $sum = $this->getJson('/api/dashboard/expenses/summary', $this->as($owner))->assertOk();
        $this->assertSame(12000, $sum->json('paid_minor'));
        $this->assertSame(0, $sum->json('unpaid_minor'));
        $this->assertSame(-12000, $sum->json('cash_flow.net_minor')); // no sales yet

        $csv = $this->get('/api/dashboard/expenses/export', $this->as($owner))->assertOk()->assertHeader('content-type', 'text/csv; charset=UTF-8')->getContent();
        $this->assertStringContainsString('120.00', $csv);
        $this->assertStringContainsString("'=HYPERLINK", $csv); // never a live formula in a spreadsheet
        $this->assertStringNotContainsString(',=HYPERLINK', $csv);
    }

    public function test_nobody_approves_their_own_expense_except_the_owner_whose_own_are_approved_at_once(): void
    {
        $cat = $this->category();
        $owner = $this->owner();
        $own = $this->postJson('/api/dashboard/expenses', ['category_id' => $cat, 'description' => 'Fuel', 'amount_minor' => 5000, 'incurred_on' => now()->toDateString()], $this->as($owner))->assertCreated();
        $own->assertJsonPath('data.status', 'approved');

        // A manager's own request cannot be approved by that manager.
        $t = $this->postJson('/api/dashboard/staff/invitations', ['email' => 'mgr@example.com', 'role' => 'manager'], $this->as($this->owner()))->json('link');
        $this->postJson('/api/invitations/'.basename($t), ['name' => 'Mgr', 'password' => 'a-good-password'])->assertCreated();
        $mgr = $this->login('mgr@example.com', 'a-good-password');
        $id = $this->postJson('/api/dashboard/expenses', ['category_id' => $cat, 'description' => 'Mops', 'amount_minor' => 900, 'incurred_on' => now()->toDateString()], $this->as($mgr))->assertCreated()->json('data.id');
        $this->postJson("/api/dashboard/expenses/$id/decision", ['decision' => 'approved'], $this->as($mgr))->assertForbidden();
        $this->postJson("/api/dashboard/expenses/$id/decision", ['decision' => 'approved'], $this->as($this->owner()))->assertOk();
    }

    public function test_a_manual_dispute_flags_the_order_keeps_its_history_and_is_settled_by_a_manager(): void
    {
        $this->paid($this->items('Banku'));
        $order = Order::firstOrFail();
        $total = (int) $order->total_minor;
        $itemsBefore = $order->items()->count();

        $this->postJson('/api/dashboard/disputes', ['order_id' => $order->id, 'reason' => 'Customer says not received'], $this->as($this->login('cashier@pastapos.test')))->assertForbidden();
        $acc = $this->login('accountant@pastapos.test');
        $d = $this->postJson('/api/dashboard/disputes', ['order_id' => $order->id, 'reason' => 'Customer says not received'], $this->as($acc))->assertCreated()->assertJsonPath('data.status', 'open')->json('data');
        $this->assertSame($total, $d['amount_minor']);
        $this->assertSame('disputed', $order->fresh()->payment_status);
        $this->assertSame($total, (int) $order->fresh()->total_minor); // the original totals are untouched
        $this->assertSame($itemsBefore, $order->items()->count());
        $this->assertDatabaseHas('outbox_events', ['type' => 'dispute.opened']);
        $this->postJson('/api/dashboard/disputes', ['order_id' => $order->id, 'reason' => 'again'], $this->as($acc))->assertStatus(409);

        $this->postJson("/api/dashboard/disputes/{$d['id']}/evidence", ['evidence' => 'Collected with code 4821 at 12:04'], $this->as($acc))->assertOk()->assertJsonPath('data.status', 'evidence_submitted');
        $this->postJson("/api/dashboard/disputes/{$d['id']}/resolve", ['outcome' => 'won'], $this->as($acc))->assertForbidden(); // the accountant documents, a manager decides

        $owner = $this->owner();
        $this->postJson("/api/dashboard/disputes/{$d['id']}/resolve", ['outcome' => 'won', 'note' => 'Bank sided with us'], $this->as($owner))->assertOk()->assertJsonPath('data.status', 'won');
        $this->assertSame('verified', $order->fresh()->payment_status);
        $this->postJson("/api/dashboard/disputes/{$d['id']}/resolve", ['outcome' => 'lost'], $this->as($owner))->assertStatus(409);
        $this->postJson("/api/dashboard/disputes/{$d['id']}/evidence", ['evidence' => 'late'], $this->as($acc))->assertStatus(409);
        $this->assertDatabaseHas('audit_logs', ['action' => 'dispute.won']);

        // A lost dispute shows as a chargeback.
        $x = $this->postJson('/api/dashboard/disputes', ['order_id' => $order->id, 'reason' => 'Second claim'], $this->as($this->owner()))->assertCreated()->json('data.id');
        $this->postJson("/api/dashboard/disputes/$x/resolve", ['outcome' => 'lost'], $this->as($this->owner()))->assertOk();
        $this->assertSame('chargeback', $order->fresh()->payment_status);

        // The finance view counts open disputes.
        $this->getJson('/api/dashboard/payments', $this->as($this->owner()))->assertOk()->assertJsonPath('reconciliation.open_disputes', 0);
    }

    public function test_paystack_dispute_events_open_and_settle_a_dispute_idempotently(): void
    {
        config(['payments.paystack.secret_key' => 'sk_test_abc123', 'payments.paystack.webhook_secret' => null, 'payments.paystack.verify_ips' => false]);
        $this->paid($this->items('Banku'));
        $order = Order::firstOrFail();
        $ref = PaymentAttempt::latest('id')->value('provider_txn_id');
        $send = function (array $payload) {
            $raw = json_encode($payload);
            return $this->call('POST', '/api/webhooks/payments/paystack', [], [], [], ['CONTENT_TYPE' => 'application/json', 'HTTP_X_PAYSTACK_SIGNATURE' => hash_hmac('sha512', $raw, 'sk_test_abc123')], $raw);
        };
        $create = ['event' => 'charge.dispute.create', 'data' => ['id' => 777, 'category' => 'fraud', 'transaction' => ['reference' => $ref, 'amount' => (int) $order->total_minor]]];

        $send($create)->assertOk()->assertJsonPath('dispute', 'charge.dispute.create');
        $send($create)->assertOk(); // a resent webhook
        $this->assertSame(1, PaymentDispute::count());
        $d = PaymentDispute::firstOrFail();
        $this->assertSame('paystack', $d->source);
        $this->assertSame('disputed', $order->fresh()->payment_status);

        $send(['event' => 'charge.dispute.resolve', 'data' => ['id' => 777, 'resolution' => 'merchant-accepted', 'transaction' => ['reference' => $ref]]])->assertOk();
        $this->assertSame('lost', $d->fresh()->status);
        $this->assertSame('chargeback', $order->fresh()->payment_status);

        // Unknown transactions and unsigned calls change nothing.
        $send(['event' => 'charge.dispute.create', 'data' => ['id' => 1, 'transaction' => ['reference' => 'nope']]])->assertOk()->assertJsonPath('ignored', 'unknown transaction');
        $this->call('POST', '/api/webhooks/payments/paystack', [], [], [], ['CONTENT_TYPE' => 'application/json', 'HTTP_X_PAYSTACK_SIGNATURE' => 'bad'], json_encode($create))->assertStatus(401);
        $this->assertSame(1, PaymentDispute::count());
    }
}
