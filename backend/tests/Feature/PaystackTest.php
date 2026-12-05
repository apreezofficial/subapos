<?php

namespace Tests\Feature;

use App\Models\CheckoutIntent;
use App\Models\Order;
use App\Models\PaymentAttempt;
use App\Models\Refund;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;

/** The Paystack adapter, against a faked Paystack API. Field names and rules follow Paystack's published docs. */
class PaystackTest extends ApiTestCase
{
    private const SECRET = 'sk_test_abc123';
    private const WHSEC = 'whsec_test_signing';

    private mixed $initResponse = null;
    private mixed $verifyResponse = null;
    private mixed $refundResponse = null;

    protected function setUp(): void
    {
        parent::setUp();
        config([
            'payments.provider' => 'paystack',
            'payments.paystack.secret_key' => self::SECRET,
            'payments.paystack.webhook_secret' => null,
            'payments.paystack.verify_ips' => false,
            'payments.paystack.callback_url' => 'https://shop.test/s/{slug}/pay/{public_id}',
        ]);
        Http::preventStrayRequests();
        Http::fake(function (Request $req) {
            $u = $req->url();
            if (str_ends_with($u, '/transaction/initialize')) {
                return $this->initResponse ?? Http::response(['status' => true, 'message' => 'Authorization URL created', 'data' => ['authorization_url' => 'https://checkout.paystack.com/abc123', 'access_code' => 'abc123', 'reference' => 'x']]);
            }
            if (str_contains($u, '/transaction/verify/')) {
                $v = $this->verifyResponse;
                if ($v instanceof \Closure) return $v($req);
                return $v ?? Http::response(['status' => false, 'message' => 'down'], 500);
            }
            if (str_ends_with($u, '/refund')) return $this->refundResponse ?? Http::response(['status' => true, 'message' => 'Refund has been queued for processing', 'data' => ['status' => 'pending', 'amount' => 5000]]);
            return Http::response([], 404);
        });
    }

    /** @return array{0:string, 1:string} [publicId, paystack reference] */
    private function start(string $item = 'Beef Stew', int $qty = 1, array $extra = [], string $method = 'momo'): array
    {
        $id = $this->intent($this->items($item, $qty), $extra)->assertSuccessful()->json('intent.public_id');
        $this->startPay($id, $method)->assertCreated();

        return [$id, PaymentAttempt::latest('id')->value('provider_txn_id')];
    }

    /** What Paystack's verify endpoint would say for this checkout. Override fields to simulate problems. */
    private function paystackSays(string $publicId, array $override = []): void
    {
        $intent = CheckoutIntent::where('public_id', $publicId)->firstOrFail();
        $attempt = $intent->attempts()->latest('id')->firstOrFail();
        $data = array_replace_recursive([
            'id' => 4099260516, 'status' => 'success', 'reference' => $attempt->provider_txn_id, 'amount' => (int) $intent->total_minor,
            'currency' => 'GHS', 'channel' => 'mobile_money', 'metadata' => ['intent_reference' => $intent->reference, 'intent' => $intent->public_id],
        ], $override);
        $this->verifyResponse = Http::response(['status' => true, 'message' => 'Verification successful', 'data' => $data]);
    }

    private function webhook(string $reference, array $headers = [], ?string $raw = null, string $event = 'charge.success')
    {
        $raw ??= json_encode(['event' => $event, 'data' => ['id' => 4099260516, 'reference' => $reference, 'status' => 'success', 'amount' => 999999, 'currency' => 'GHS']]);
        $server = ['CONTENT_TYPE' => 'application/json'];
        foreach ($headers as $k => $v) $server['HTTP_'.strtoupper(str_replace('-', '_', $k))] = $v;

        return $this->call('POST', '/api/webhooks/payments/paystack', [], [], [], $server, $raw);
    }

    private function legacy(string $raw): array
    {
        return ['x-paystack-signature' => hash_hmac('sha512', $raw, self::SECRET)];
    }

    private function signedWebhook(string $reference, string $event = 'charge.success')
    {
        $raw = json_encode(['event' => $event, 'data' => ['id' => 4099260516, 'reference' => $reference, 'status' => 'success', 'amount' => 999999, 'currency' => 'GHS']]);

        return $this->webhook($reference, $this->legacy($raw), $raw, $event);
    }

    private function sentTo(string $suffix): int
    {
        return Http::recorded(fn (Request $r) => str_contains($r->url(), $suffix))->count();
    }

    /* ---------- starting a payment ---------- */

    public function test_starting_a_payment_creates_a_hosted_paystack_checkout_with_the_right_request(): void
    {
        [$id, $ref] = $this->start('Beef Stew', 1);
        $intent = CheckoutIntent::where('public_id', $id)->firstOrFail();

        Http::assertSent(function (Request $r) use ($intent, $ref, $id) {
            return $r->url() === 'https://api.paystack.co/transaction/initialize'
                && $r->hasHeader('Authorization', 'Bearer '.self::SECRET)
                && $r['amount'] === '6000'                       // pesewas, the subunit of GHS
                && $r['currency'] === 'GHS'
                && $r['reference'] === $ref && str_starts_with($ref, 'PS-')
                && $r['channels'] === ['mobile_money']
                && $r['callback_url'] === "https://shop.test/s/a-plus-restaurant/pay/$id"
                && str_ends_with($r['email'], '@customers.invalid')
                && json_decode($r['metadata'], true)['intent_reference'] === $intent->reference;
        });
        $a = PaymentAttempt::firstOrFail();
        $this->assertSame('paystack', $a->provider);
        $this->assertSame('https://checkout.paystack.com/abc123', $a->checkout_url);
        $this->assertSame(0, Order::count(), 'starting a payment creates no order');
    }

    public function test_the_response_gives_the_checkout_link_and_hides_provider_internals(): void
    {
        $id = $this->intent($this->items('Banku'))->json('intent.public_id');
        $res = $this->startPay($id)->assertCreated();

        $this->assertSame('https://checkout.paystack.com/abc123', $res->json('attempt.checkout_url'));
        $this->assertSame('paystack', $res->json('attempt.provider'));
        $this->assertArrayNotHasKey('txn_id', $res->json('attempt'));
    }

    public function test_card_uses_the_card_channel_and_a_customer_email_is_passed_on(): void
    {
        $this->start('Banku', 1, ['customer_email' => 'ama@example.com'], 'card');

        Http::assertSent(fn (Request $r) => str_ends_with($r->url(), '/transaction/initialize') && $r['channels'] === ['card'] && $r['email'] === 'ama@example.com');
    }

    public function test_if_paystack_cannot_start_the_payment_nothing_is_stored_and_the_checkout_stays_open(): void
    {
        $this->initResponse = Http::response(['status' => false, 'message' => 'Invalid key'], 401);
        $id = $this->intent($this->items('Banku'))->json('intent.public_id');

        $this->startPay($id)->assertStatus(502);
        $this->assertSame(0, PaymentAttempt::count());
        $this->assertSame('awaiting_payment', CheckoutIntent::where('public_id', $id)->value('status'));

        $this->initResponse = null; // Paystack recovers: the same checkout can be retried
        $this->startPay($id)->assertCreated();
    }

    public function test_without_a_secret_key_payments_report_not_configured(): void
    {
        config(['payments.paystack.secret_key' => null]);
        $id = $this->intent($this->items('Banku'))->json('intent.public_id');

        $this->startPay($id)->assertStatus(503);
        $this->assertSame(0, Http::recorded()->count());
    }

    /* ---------- webhooks: authentication ---------- */

    public function test_a_valid_legacy_signature_verifies_with_paystack_and_releases_one_order(): void
    {
        [$id, $ref] = $this->start('Beef Stew', 2);
        $this->paystackSays($id);

        $this->signedWebhook($ref)->assertOk()->assertJsonPath('outcome', 'released');
        $this->assertSame(1, Order::count());
        $this->assertSame(1, $this->sentTo('/transaction/verify/'), 'the payment is checked with Paystack, not trusted from the webhook');
        $this->assertSame('paid', CheckoutIntent::where('public_id', $id)->value('status'));
        $this->assertSame(12000, Order::firstOrFail()->total_minor);
    }

    public function test_a_resent_or_retried_webhook_never_creates_a_second_order(): void
    {
        [$id, $ref] = $this->start();
        $this->paystackSays($id);

        $this->signedWebhook($ref)->assertOk()->assertJsonPath('outcome', 'released');
        $this->signedWebhook($ref)->assertOk()->assertJsonPath('outcome', 'already_released');
        $this->signedWebhook($ref)->assertOk()->assertJsonPath('outcome', 'already_released');

        $this->assertSame(1, Order::count());
    }

    public function test_a_bad_or_missing_signature_is_rejected_before_paystack_is_even_called(): void
    {
        [$id, $ref] = $this->start();
        $this->paystackSays($id);

        $this->webhook($ref, ['x-paystack-signature' => str_repeat('0', 128)])->assertStatus(401);
        $this->webhook($ref)->assertStatus(401);
        $this->webhook($ref, ['x-paystack-signature' => 'nope'])->assertStatus(401);

        $this->assertSame(0, Order::count());
        $this->assertSame(0, $this->sentTo('/transaction/verify/'));
    }

    public function test_a_tampered_body_fails_the_signature(): void
    {
        [$id, $ref] = $this->start();
        $this->paystackSays($id);
        $signedFor = json_encode(['event' => 'charge.success', 'data' => ['reference' => 'other']]);

        $this->webhook($ref, $this->legacy($signedFor))->assertStatus(401);
        $this->assertSame(0, Order::count());
    }

    public function test_without_a_secret_key_the_webhook_refuses_everything(): void
    {
        config(['payments.paystack.secret_key' => null]);
        $raw = json_encode(['event' => 'charge.success', 'data' => ['reference' => 'x']]);

        // An HMAC with an empty key would be trivially forgeable, so nothing is accepted at all.
        $this->webhook('x', ['x-paystack-signature' => hash_hmac('sha512', $raw, '')], $raw)->assertStatus(503);
    }

    public function test_the_timestamped_signature_is_checked_against_the_time_window_and_every_v1_value(): void
    {
        config(['payments.paystack.webhook_secret' => self::WHSEC]);
        [$id, $ref] = $this->start();
        $this->paystackSays($id);
        $raw = json_encode(['event' => 'charge.success', 'data' => ['id' => 1, 'reference' => $ref]]);
        $sig = fn (int $t, string $secret = self::WHSEC) => hash_hmac('sha512', $t.'.'.$raw, $secret);

        // Stale (replayed) event, wrong secret, and a bad signature with a valid legacy one attached all fail.
        $this->webhook($ref, ['paystack-signature' => "t=".(time() - 400).",v1=whk_1:".$sig(time() - 400)], $raw)->assertStatus(401);
        $this->webhook($ref, ['paystack-signature' => "t=".time().",v1=whk_1:".$sig(time(), 'whsec_wrong')], $raw)->assertStatus(401);
        $this->webhook($ref, ['paystack-signature' => 't='.time().',v1=whk_1:'.str_repeat('a', 128)] + $this->legacy($raw), $raw)->assertStatus(401);
        $this->assertSame(0, Order::count());

        // Two keys during a rotation: the second one is valid.
        $t = time();
        $this->webhook($ref, ['paystack-signature' => "t=$t,v1=whk_old:".str_repeat('b', 128).",v1=whk_new:".$sig($t)], $raw)->assertOk()->assertJsonPath('outcome', 'released');
        $this->assertSame(1, Order::count());
    }

    public function test_only_the_published_ips_are_accepted_when_ip_checking_is_on(): void
    {
        config(['payments.paystack.verify_ips' => true]);
        [$id, $ref] = $this->start();
        $this->paystackSays($id);
        $raw = json_encode(['event' => 'charge.success', 'data' => ['id' => 1, 'reference' => $ref]]);

        $this->webhook($ref, $this->legacy($raw), $raw)->assertStatus(403); // 127.0.0.1 is not a Paystack address
        $this->assertSame(0, Order::count());

        $res = $this->withServerVariables(['REMOTE_ADDR' => '52.31.139.75'])->call('POST', '/api/webhooks/payments/paystack', [], [], [], ['CONTENT_TYPE' => 'application/json', 'HTTP_X_PAYSTACK_SIGNATURE' => hash_hmac('sha512', $raw, self::SECRET)], $raw);
        $res->assertOk();
        $this->assertSame(1, Order::count());
    }

    public function test_other_events_are_acknowledged_and_ignored(): void
    {
        [, $ref] = $this->start();

        $this->signedWebhook($ref, 'charge.failed')->assertOk()->assertJsonPath('ignored', 'charge.failed');
        $this->assertSame(0, Order::count());
        $this->assertSame(0, $this->sentTo('/transaction/verify/'));
    }

    /* ---------- verification: the provider's record decides ---------- */

    public function test_a_webhook_claiming_success_cannot_override_what_paystack_reports(): void
    {
        // The body above says amount 999999 and "success"; Paystack's own record says GH₵0.01 was paid.
        [$id, $ref] = $this->start('Assorted Meat Noodles');
        $this->paystackSays($id, ['amount' => 1]);

        $this->signedWebhook($ref)->assertOk()->assertJsonPath('outcome', 'quarantined');
        $this->assertSame(0, Order::count());
        $this->assertSame('quarantined', CheckoutIntent::where('public_id', $id)->value('status'));
        $this->assertDatabaseHas('payment_exceptions', ['type' => 'amount_mismatch', 'resolved' => false]);
    }

    public function test_wrong_currency_or_a_transaction_that_is_not_ours_is_held(): void
    {
        [$id, $ref] = $this->start();
        $this->paystackSays($id, ['currency' => 'USD']);
        $this->signedWebhook($ref)->assertJsonPath('outcome', 'quarantined');
        $this->assertSame(0, Order::count());

        // Same amount and currency but the metadata does not point at this checkout (someone else's payment).
        [$id2, $ref2] = $this->start('Banku', 1, ['customer_phone' => '0241112222']);
        $this->paystackSays($id2, ['metadata' => ['intent_reference' => 'PP-SOMEONE-ELSE']]);
        $this->signedWebhook($ref2)->assertJsonPath('outcome', 'quarantined');
        $this->assertSame(0, Order::count());
    }

    public function test_a_payment_that_is_not_complete_releases_nothing_and_asks_paystack_to_retry(): void
    {
        foreach (['abandoned', 'ongoing', 'pending', 'processing', 'queued'] as $i => $status) {
            [$id, $ref] = $this->start('Banku', 1, ['customer_phone' => "02400000$i"]);
            $this->paystackSays($id, ['status' => $status]);

            // 503 makes Paystack redeliver the event (it retries unacknowledged events for 72 hours).
            $this->signedWebhook($ref)->assertStatus(503)->assertJsonPath('outcome', 'pending');
        }
        $this->assertSame(0, Order::count());
    }

    public function test_if_paystack_is_unreachable_nothing_is_released_and_the_retry_succeeds(): void
    {
        [$id, $ref] = $this->start();
        $this->verifyResponse = null; // verify returns 500

        $this->signedWebhook($ref)->assertStatus(503)->assertJsonPath('reason', 'provider unreachable');
        $this->assertSame(0, Order::count());
        $this->assertSame('pending', CheckoutIntent::where('public_id', $id)->value('status'));

        $this->paystackSays($id); // Paystack is back, and redelivers the same event
        $this->signedWebhook($ref)->assertOk()->assertJsonPath('outcome', 'released');
        $this->assertSame(1, Order::count());
    }

    public function test_a_failed_payment_frees_the_checkout_for_another_try(): void
    {
        [$id, $ref] = $this->start();
        $this->paystackSays($id, ['status' => 'failed']);

        $this->postJson("/api/checkouts/$id/verify")->assertOk()->assertJsonPath('outcome', 'failed');
        $this->assertSame('failed', PaymentAttempt::where('provider_txn_id', $ref)->value('status'));
        $this->assertSame('awaiting_payment', CheckoutIntent::where('public_id', $id)->value('status'));
        $this->assertSame(0, Order::count());

        $this->startPay($id)->assertCreated(); // retry works
    }

    /* ---------- the customer returns from Paystack ---------- */

    public function test_returning_from_paystack_verifies_immediately_without_waiting_for_the_webhook(): void
    {
        [$id] = $this->start();
        $this->paystackSays($id);

        $this->postJson("/api/checkouts/$id/verify")->assertOk()->assertJsonPath('outcome', 'released')->assertJsonPath('intent.status', 'paid');
        $this->assertSame(1, Order::count());
        $this->postJson("/api/checkouts/$id/verify")->assertOk()->assertJsonPath('outcome', 'none'); // nothing left to verify
        $this->assertSame(1, Order::count());
    }

    public function test_returning_before_paying_just_reports_pending(): void
    {
        [$id] = $this->start();
        $this->paystackSays($id, ['status' => 'abandoned']);

        $this->postJson("/api/checkouts/$id/verify")->assertOk()->assertJsonPath('outcome', 'pending')->assertJsonPath('intent.status', 'pending');
        $this->assertSame(0, Order::count());
    }

    /* ---------- reconciliation ---------- */

    public function test_reconcile_finds_a_payment_whose_webhook_never_arrived_and_closes_dead_ones(): void
    {
        [$paidId] = $this->start('Banku', 1, ['customer_phone' => '0240000001']);
        [$deadId, $deadRef] = $this->start('Beef Stew', 1, ['customer_phone' => '0240000002']);
        PaymentAttempt::query()->update(['created_at' => now()->subMinutes(10)]);

        $this->verifyResponse = null;
        $this->paystackSays($paidId);
        $paidResponse = $this->verifyResponse;
        $this->paystackSays($deadId, ['status' => 'abandoned']);
        $deadResponse = $this->verifyResponse;
        $this->verifyResponse = fn (Request $r) => str_contains($r->url(), $deadRef) ? $deadResponse : $paidResponse;

        $this->artisan('payments:reconcile')->expectsOutputToContain('checked 2, released 1, closed 0')->assertSuccessful();
        $this->assertSame(1, Order::count());
        $this->assertSame('pending', PaymentAttempt::where('provider_txn_id', $deadRef)->value('status'), 'a young abandoned attempt is left alone');

        PaymentAttempt::where('provider_txn_id', $deadRef)->update(['created_at' => now()->subDays(2)]);
        $this->artisan('payments:reconcile')->expectsOutputToContain('closed 1')->assertSuccessful();
        $this->assertSame('failed', PaymentAttempt::where('provider_txn_id', $deadRef)->value('status'));
        $this->assertSame('expired', CheckoutIntent::where('public_id', $deadId)->value('status'));
        $this->assertSame(1, Order::count());
    }

    /* ---------- refunds go back through Paystack ---------- */

    private function paidOrder(): Order
    {
        [$id, $ref] = $this->start('Assorted Meat Noodles');
        $this->paystackSays($id);
        $this->signedWebhook($ref)->assertOk();

        return Order::firstOrFail();
    }

    public function test_a_refund_is_sent_to_paystack_and_recorded_with_its_status(): void
    {
        $o = $this->paidOrder();
        $ref = PaymentAttempt::value('provider_txn_id');

        $res = $this->postJson("/api/dashboard/orders/{$o->id}/refund", ['reason' => 'Cold food', 'amount_minor' => 5000], $this->owner())->assertOk();

        Http::assertSent(fn (Request $r) => str_ends_with($r->url(), '/refund') && $r['transaction'] === $ref && $r['amount'] === 5000 && $r['merchant_note'] === 'Cold food' && preg_match('/^CN_[A-Z0-9]{8}$/', $r['reference']) === 1);
        $this->assertSame('pending', $res->json('refund.provider_status'));
        $this->assertSame('partially_refunded', $res->json('order.payment_status'));
        $this->assertSame(5000, $o->fresh()->refunded_minor);
    }

    public function test_if_paystack_rejects_the_refund_nothing_is_recorded(): void
    {
        $o = $this->paidOrder();
        $this->refundResponse = Http::response(['status' => false, 'message' => 'Insufficient balance'], 400);

        $this->postJson("/api/dashboard/orders/{$o->id}/refund", ['reason' => 'x', 'amount_minor' => 5000], $this->owner())->assertStatus(502);

        $this->assertSame(0, Refund::count());
        $this->assertSame(0, $o->fresh()->refunded_minor);
        $this->assertSame('verified', $o->fresh()->payment_status);
    }

    public function test_cash_refunds_never_touch_paystack(): void
    {
        $h = $this->owner();
        $this->postJson('/api/dashboard/shift/open', ['float_minor' => 0], $h)->assertCreated();
        $cash = $this->postJson('/api/dashboard/orders', ['method' => 'cash', 'items' => $this->items('Banku')], $h)->assertCreated()->json('data');

        $this->postJson("/api/dashboard/orders/{$cash['id']}/refund", ['reason' => 'x', 'amount_minor' => 1000], $h)->assertOk();

        $this->assertSame(0, $this->sentTo('/refund'));
    }

    /* ---------- mock tooling is off in real mode ---------- */

    public function test_the_sandbox_and_mock_webhook_do_not_exist_when_paystack_is_the_provider(): void
    {
        $this->postJson('/api/sandbox/gateway/TX-ANY', ['action' => 'approve'])->assertNotFound();
        $this->postJson('/api/webhooks/payments/mock', [])->assertNotFound();
    }
}
