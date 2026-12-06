<?php

namespace Tests\Feature;

use App\Models\CheckoutIntent;
use App\Models\Order;
use App\Models\PaymentException;
use App\Services\WebhookService;

/** Acceptance tests for the payment-first release rule (PAY-01 to PAY-06, INV-01). */
class PaymentFlowTest extends ApiTestCase
{
    public function test_pay_01_unpaid_checkout_never_becomes_an_order(): void
    {
        [$id] = $this->checkout($this->items('Assorted Meat Noodles'));

        $this->assertSame(0, Order::count());
        $this->getJson("/api/checkouts/$id")->assertJsonPath('intent.status', 'pending')->assertJsonPath('order', null);
        $this->getJson('/api/dashboard/orders', $this->owner())->assertOk()->assertJsonPath('total', 0);
    }

    public function test_pay_02_exact_verified_payment_creates_exactly_one_order_and_consumes_stock(): void
    {
        $p = $this->product('Banku');
        $p->update(['stock' => 5]);

        $id = $this->paid($this->items('Banku', 2));

        $this->assertSame(1, Order::count());
        $order = Order::firstOrFail();
        $this->assertSame('verified', $order->payment_status);
        $this->assertSame(8000, $order->total_minor);
        $this->assertNotNull($order->collection_code);
        $this->assertSame(3, $p->fresh()->stock);
        $this->assertSame($order->id, CheckoutIntent::where('public_id', $id)->value('order_id'));
        $this->assertDatabaseHas('outbox_events', ['type' => 'order.paid', 'business_id' => $order->business_id]);
    }

    public function test_pay_03_forged_webhook_and_wrong_amount_do_not_release(): void
    {
        [, $txn] = $this->checkout($this->items('Assorted Meat Noodles'));
        $this->gateway($txn, 'forged')->assertOk()->assertJsonPath('results.0.error', 'invalid signature');
        $this->assertSame(0, Order::count());

        [$id2, $txn2] = $this->checkout($this->items('Assorted Meat Noodles'));
        $this->gateway($txn2, 'approve_wrong_amount')->assertOk()->assertJsonPath('results.0.outcome', 'quarantined');
        $this->assertSame(0, Order::count(), 'GH₵159.99 must not release a GH₵160 order');
        $this->assertSame('quarantined', CheckoutIntent::where('public_id', $id2)->value('status'));
        $this->assertDatabaseHas('payment_exceptions', ['type' => 'amount_mismatch', 'resolved' => false]);
    }

    public function test_pay_03_raw_webhook_route_rejects_bad_signature_and_ignores_body_claims(): void
    {
        [, $txn] = $this->checkout($this->items('Banku'));
        $raw = json_encode(['eventId' => 'evt_x', 'txnId' => $txn, 'amount_minor' => 1, 'status' => 'success']);

        $this->call('POST', '/api/webhooks/payments/mock', [], [], [], ['HTTP_X_SIGNATURE' => 'nope', 'CONTENT_TYPE' => 'application/json'], $raw)->assertStatus(401);
        // A correctly signed event whose body claims "success" still releases nothing: the provider's own record says pending.
        $r = $this->call('POST', '/api/webhooks/payments/mock', [], [], [], ['HTTP_X_SIGNATURE' => WebhookService::sign($raw), 'CONTENT_TYPE' => 'application/json'], $raw);
        $r->assertOk()->assertJsonPath('outcome', 'pending');
        $this->assertSame(0, Order::count());
    }

    public function test_pay_04_replayed_and_duplicate_events_produce_one_order(): void
    {
        [, $txn] = $this->checkout($this->items('Beef Stew'));

        $res = $this->gateway($txn, 'replay')->assertOk()->json('results');

        $this->assertSame('released', $res[0]['outcome']);
        $this->assertTrue($res[1]['duplicate']);
        $this->assertSame('already_released', $res[2]['outcome']);
        $this->assertSame(1, Order::count());
    }

    public function test_pay_05_late_payment_releases_only_if_nothing_changed(): void
    {
        // Same prices and stock: released.
        [$id, $txn] = $this->checkout($this->items('Beef Stew'));
        CheckoutIntent::where('public_id', $id)->update(['expires_at' => now()->subMinute()]);
        $this->gateway($txn, 'approve')->assertJsonPath('results.0.outcome', 'released');

        // Price changed after the checkout was created: held for finance, nothing reaches the kitchen.
        [, $txn2] = $this->checkout($this->items('Banku'));
        $this->product('Banku')->update(['price' => 99]);
        $this->gateway($txn2, 'approve')->assertJsonPath('results.0.outcome', 'quarantined');
        $this->assertSame(1, Order::count());
        $this->assertDatabaseHas('payment_exceptions', ['type' => 'late_payment_unavailable']);
    }

    public function test_pay_06_declined_payment_can_be_retried_safely(): void
    {
        [$id, $txn] = $this->checkout($this->items('Banku'));
        $this->startPay($id)->assertStatus(409); // an attempt is already in progress

        $this->gateway($txn, 'decline')->assertJsonPath('results.0.outcome', 'failed');
        $this->assertSame(0, Order::count());
        $this->getJson("/api/checkouts/$id")->assertJsonPath('intent.status', 'awaiting_payment')->assertJsonPath('attempt.status', 'failed');

        $txn2 = $this->startPay($id, 'card')->assertCreated()->json('attempt.txn_id');
        $this->gateway($txn2, 'approve')->assertJsonPath('results.0.outcome', 'released');
        $this->assertSame(1, Order::count());
    }

    public function test_second_successful_payment_for_the_same_order_is_flagged_not_duplicated(): void
    {
        [$id, $txn] = $this->checkout($this->items('Banku'));
        $this->gateway($txn, 'approve');
        $order = Order::firstOrFail();

        // Force a second successful provider transaction for an already released intent.
        $intent = CheckoutIntent::where('public_id', $id)->first();
        $intent->update(['status' => 'awaiting_payment']);
        $txn2 = $this->startPay($id)->assertCreated()->json('attempt.txn_id');
        $this->gateway($txn2, 'approve')->assertJsonPath('results.0.outcome', 'quarantined');

        $this->assertSame(1, Order::count());
        $this->assertSame($order->id, $intent->fresh()->order_id);
        $this->assertDatabaseHas('payment_exceptions', ['type' => 'excess_payment']);
    }

    public function test_expired_checkout_cannot_start_a_new_payment(): void
    {
        $id = $this->intent($this->items('Banku'))->assertCreated()->json('intent.public_id');
        CheckoutIntent::where('public_id', $id)->update(['expires_at' => now()->subMinute()]);

        $this->startPay($id)->assertStatus(410);
        $this->getJson("/api/checkouts/$id")->assertJsonPath('intent.status', 'expired');
    }

    public function test_idempotency_key_dedupes_open_checkouts_but_never_traps_a_retry(): void
    {
        $h = ['Idempotency-Key' => 'k-1'];
        $a = $this->intent($this->items('Banku'), [], $h)->assertCreated()->json('intent.public_id');
        $b = $this->intent($this->items('Banku'), [], $h)->assertOk()->json('intent.public_id');
        $this->assertSame($a, $b);

        // After the payment is held, the same key gives a fresh checkout.
        $txn = $this->startPay($a)->json('attempt.txn_id');
        $this->gateway($txn, 'approve_wrong_amount');
        $c = $this->intent($this->items('Banku'), [], $h)->assertCreated()->json('intent.public_id');
        $this->assertNotSame($a, $c);
    }

    public function test_inv_01_last_item_cannot_be_oversold(): void
    {
        $this->product('Beef Stew')->update(['stock' => 1]);
        [, $txnA] = $this->checkout($this->items('Beef Stew'));
        [, $txnB] = $this->checkout($this->items('Beef Stew'), ['customer_phone' => '0241112222']); // both pass the soft check

        $this->gateway($txnA, 'approve')->assertJsonPath('results.0.outcome', 'released');
        $this->gateway($txnB, 'approve')->assertJsonPath('results.0.outcome', 'quarantined');

        $this->assertSame(1, Order::count());
        $this->assertSame(0, $this->product('Beef Stew')->stock);
    }

    public function test_tampered_table_token_is_ignored_and_signed_one_is_honoured(): void
    {
        $bad = $this->intent($this->items('Banku'), ['table_label' => '4', 'table_token' => 'forged'])->assertCreated();
        $this->assertNull($bad->json('intent.table_label'));

        $token = $this->getJson('/api/dashboard/qr-tokens?tables=5', $this->owner())->assertOk()->json('tokens.4');
        $good = $this->intent($this->items('Banku'), ['table_label' => '4', 'table_token' => $token], ['Idempotency-Key' => 'other'])->assertCreated();
        $this->assertSame('4', $good->json('intent.table_label'));
        $this->assertSame('qr', CheckoutIntent::where('public_id', $good->json('intent.public_id'))->value('channel'));
    }

    public function test_exceptions_are_visible_to_finance_and_can_be_resolved_by_a_manager(): void
    {
        [, $txn] = $this->checkout($this->items('Assorted Meat Noodles'));
        $this->gateway($txn, 'approve_wrong_amount');
        $h = $this->owner();

        $res = $this->getJson('/api/dashboard/payments', $h)->assertOk();
        $this->assertSame(1, $res->json('reconciliation.open_exceptions'));
        $this->assertSame(0, $res->json('reconciliation.orders_without_payment'));

        $ex = PaymentException::firstOrFail();
        $this->postJson("/api/dashboard/payment-exceptions/{$ex->id}/resolve", ['resolution' => 'refunded'], $h)->assertOk();
        $this->assertSame(0, $this->getJson('/api/dashboard/payments', $h)->json('reconciliation.open_exceptions'));
    }

    public function test_a_brand_new_customer_with_no_points_record_can_pay_and_earns_points(): void
    {
        \App\Models\Customer::query()->delete();
        $this->paid($this->items('Beef Waakye', 1));

        $this->assertDatabaseCount('orders', 1);
        $this->assertSame(7, (int) \App\Models\Customer::where('phone', '0240000000')->value('points'), 'GH₵70 earns 7 points');
    }
}
