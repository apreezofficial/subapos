<?php

namespace App\Services;

use App\Models\CheckoutIntent;
use App\Models\GatewayTransaction;
use App\Models\PaymentAttempt;
use App\Models\PaymentException;
use App\Services\Gateways\PaystackClient;
use App\Services\Gateways\PaystackException;
use App\Services\Gateways\ProviderRecord;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Symfony\Component\HttpKernel\Exception\HttpException;

class PaymentService
{
    public function __construct(private OrderReleaseService $orders, private PaystackClient $paystack) {}

    public static function provider(): string
    {
        return config('payments.provider') === 'paystack' ? 'paystack' : 'mock';
    }

    /** Starts a gateway attempt. A new attempt is allowed only once the previous one is resolved. */
    public function start(CheckoutIntent $i, string $method): PaymentAttempt
    {
        return DB::transaction(function () use ($i, $method) {
            $i = CheckoutIntent::whereKey($i->id)->lockForUpdate()->first()->refreshStatus();
            if (! in_array($method, ['momo', 'card'], true)) throw new HttpException(422, 'Choose mobile money or card.');
            match ($i->status) {
                'paid' => throw new HttpException(409, 'This order is already paid.'),
                'pending' => throw new HttpException(409, 'A payment is already in progress. Wait for it to finish.'),
                'expired' => throw new HttpException(410, 'This checkout has expired. Start again.'),
                'quarantined' => throw new HttpException(409, 'This payment is under review.'),
                default => null,
            };

            $attempt = self::provider() === 'paystack' ? $this->startPaystack($i, $method) : $this->startMock($i, $method);
            $i->update(['status' => 'pending']);

            return $attempt;
        });
    }

    private function startMock(CheckoutIntent $i, string $method): PaymentAttempt
    {
        $txn = 'TX-'.strtoupper(Str::random(12));
        GatewayTransaction::create([
            'txn_id' => $txn, 'reference' => $i->reference, 'merchant_id' => config('payments.merchant_id'),
            'amount_minor' => $i->total_minor, 'currency' => $i->currency, 'status' => 'pending',
        ]);

        return PaymentAttempt::create([
            'checkout_intent_id' => $i->id, 'method' => $method, 'provider' => 'mock', 'provider_txn_id' => $txn,
            'amount_minor' => $i->total_minor, 'currency' => $i->currency, 'status' => 'pending',
        ]);
    }

    /** Creates a Paystack hosted checkout (mobile money and card). If Paystack fails, nothing is stored and the checkout stays open. */
    private function startPaystack(CheckoutIntent $i, string $method): PaymentAttempt
    {
        if (! $this->paystack->enabled()) throw new HttpException(503, 'Payments are not configured yet.');

        $reference = 'PS-'.strtoupper(Str::random(14)); // Paystack allows only alphanumerics, "-", "." and "="
        $callback = str_replace(['{slug}', '{public_id}'], [$i->business->slug, $i->public_id], (string) config('payments.paystack.callback_url'));
        $channels = $method === 'card' ? ['card'] : ['mobile_money'];

        try {
            $data = $this->paystack->initialize($this->emailFor($i), (int) $i->total_minor, $i->currency, $reference, $channels, $callback, [
                'intent_reference' => $i->reference, 'intent' => $i->public_id, 'business' => $i->business_id,
            ]);
        } catch (PaystackException $e) {
            throw new HttpException(502, 'The payment provider could not start this payment. Try again.');
        }
        if (empty($data['authorization_url'])) throw new HttpException(502, 'The payment provider returned no checkout link.');

        return PaymentAttempt::create([
            'checkout_intent_id' => $i->id, 'method' => $method, 'provider' => 'paystack', 'provider_txn_id' => $reference,
            'amount_minor' => $i->total_minor, 'currency' => $i->currency, 'status' => 'pending', 'checkout_url' => $data['authorization_url'],
        ]);
    }

    private function emailFor(CheckoutIntent $i): string
    {
        if ($i->customer_email) return $i->customer_email;
        $local = preg_replace('/\D/', '', (string) $i->customer_phone) ?: $i->public_id;

        return $local.'@'.config('payments.paystack.placeholder_email_domain');
    }

    /** What the provider says about this attempt. For Paystack that is a live call to GET /transaction/verify. */
    private function providerRecord(PaymentAttempt $attempt, CheckoutIntent $intent): ?ProviderRecord
    {
        if ($attempt->provider === 'paystack') {
            try {
                $d = $this->paystack->verify($attempt->provider_txn_id);
            } catch (PaystackException) {
                return ProviderRecord::unreachable(); // never release (or fail) on a lookup we could not make
            }
            $status = match ($d['status'] ?? '') {
                'success' => 'success',
                'failed', 'reversed' => 'failed',
                default => 'pending', // abandoned, ongoing, pending, processing, queued
            };
            $meta = $d['metadata'] ?? null;
            if (is_string($meta)) $meta = json_decode($meta, true);

            return new ProviderRecord(
                $status, (int) ($d['amount'] ?? 0), strtoupper((string) ($d['currency'] ?? '')),
                ($d['reference'] ?? null) === $attempt->provider_txn_id && is_array($meta) && ($meta['intent_reference'] ?? null) === $intent->reference,
            );
        }

        $g = GatewayTransaction::where('txn_id', $attempt->provider_txn_id)->first();
        if (! $g) return null;

        return new ProviderRecord($g->status, (int) $g->amount_minor, $g->currency, $g->merchant_id === config('payments.merchant_id') && $g->reference === $intent->reference);
    }

    /**
     * Verifies a provider transaction against the provider's own record (never the webhook body) and releases the order.
     * Intent and attempt rows are locked, so concurrent or replayed webhooks cannot create a second order.
     *
     * @return array{outcome:string, reason?:string, order_id?:int}
     */
    public function confirm(string $txnId): array
    {
        $result = DB::transaction(function () use ($txnId) {
            $attempt = PaymentAttempt::where('provider_txn_id', $txnId)->lockForUpdate()->first();
            if (! $attempt) return ['outcome' => 'ignored', 'reason' => 'unknown transaction'];
            $intent = CheckoutIntent::whereKey($attempt->checkout_intent_id)->lockForUpdate()->first();

            if ($attempt->status === 'verified') return ['outcome' => 'already_released', 'order_id' => $intent->order_id];
            $rec = $this->providerRecord($attempt, $intent);
            if (! $rec) return ['outcome' => 'ignored', 'reason' => 'unknown transaction'];
            if ($rec->unreachable) return ['outcome' => 'pending', 'reason' => 'provider unreachable'];
            if ($rec->status === 'pending') return ['outcome' => 'pending'];
            if ($rec->status === 'failed') {
                $attempt->update(['status' => 'failed']);
                if ($intent->status === 'pending') $intent->update(['status' => $intent->expires_at->isPast() ? 'expired' : 'awaiting_payment']);
                return ['outcome' => 'failed'];
            }

            $hold = function (string $type, string $detail) use ($attempt, $intent, $txnId): array {
                PaymentException::create(['checkout_intent_id' => $intent->id, 'txn_id' => $txnId, 'type' => $type, 'detail' => $detail]);
                $attempt->update(['status' => 'refund_pending']);
                if (! $intent->order_id) $intent->update(['status' => 'quarantined']);
                return ['outcome' => 'quarantined', 'reason' => $detail];
            };

            if (! $rec->matchesIntent || $rec->currency !== $intent->currency || $rec->amountMinor !== (int) $intent->total_minor) {
                return $hold('amount_mismatch', sprintf('Provider reported %s %.2f, expected %s %.2f', $rec->currency ?: '?', $rec->amountMinor / 100, $intent->currency, $intent->total_minor / 100));
            }
            if ($intent->order_id) return $hold('excess_payment', 'A second successful payment arrived for an order that is already released');

            // Late payment or stock gone: only release if everything is still available at the same price.
            if ($problem = $this->orders->stockProblem($intent)) {
                return $hold('late_payment_unavailable', $problem);
            }

            $attempt->update(['status' => 'verified', 'verified_at' => now()]);
            $order = $this->orders->release($intent, $attempt->method);
            $intent->update(['status' => 'paid', 'order_id' => $order->id]);

            return ['outcome' => 'released', 'order_id' => $order->id];
        });

        // Tell the kitchen and staff phones straight away. The scheduled outbox run stays as the retry safety net.
        if (($result['outcome'] ?? '') === 'released' && config('payments.publish_outbox_inline', true)) {
            try { app(OutboxPublisher::class)->run(5); } catch (\Throwable $e) { report($e); }
        }

        return $result;
    }

    /** The customer came back from the provider (or a poller asked): verify the open attempt now instead of waiting for a webhook. */
    public function verifyOpenAttempt(CheckoutIntent $i): array
    {
        $attempt = $i->attempts()->where('status', 'pending')->latest('id')->first();

        return $attempt ? $this->confirm($attempt->provider_txn_id) : ['outcome' => 'none'];
    }

    /**
     * Safety net for missed webhooks, failed or abandoned payments (Paystack only sends webhooks for successes).
     * Attempts still unresolved after a day are closed so the checkout does not hang forever.
     *
     * @return array{checked:int, released:int, closed:int}
     */
    public function reconcilePending(int $olderThanMinutes = 2): array
    {
        $checked = $released = $closed = 0;
        $ids = PaymentAttempt::where('provider', 'paystack')->where('status', 'pending')
            ->where('created_at', '<=', now()->subMinutes($olderThanMinutes))->orderBy('id')->limit(100)->pluck('provider_txn_id', 'id');

        foreach ($ids as $id => $txn) {
            $checked++;
            $r = $this->confirm($txn);
            if ($r['outcome'] === 'released') $released++;
            if ($r['outcome'] === 'pending' && ($r['reason'] ?? '') !== 'provider unreachable') {
                $a = PaymentAttempt::find($id);
                if ($a && $a->status === 'pending' && $a->created_at->lt(now()->subDay())) {
                    $a->update(['status' => 'failed']);
                    CheckoutIntent::whereKey($a->checkout_intent_id)->where('status', 'pending')->update(['status' => 'expired']);
                    $closed++;
                }
            }
        }

        return compact('checked', 'released', 'closed');
    }
}
