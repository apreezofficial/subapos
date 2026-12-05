<?php

namespace App\Services;

use App\Models\CheckoutIntent;
use App\Models\GatewayTransaction;
use App\Models\PaymentAttempt;
use App\Models\PaymentException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Symfony\Component\HttpKernel\Exception\HttpException;

class PaymentService
{
    public function __construct(private OrderReleaseService $orders) {}

    /** Starts a gateway attempt. A new attempt is only allowed once the previous one is resolved. */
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

            $txn = 'TX-'.strtoupper(Str::random(12));
            GatewayTransaction::create([
                'txn_id' => $txn, 'reference' => $i->reference, 'merchant_id' => config('payments.merchant_id'),
                'amount_minor' => $i->total_minor, 'currency' => $i->currency, 'status' => 'pending',
            ]);
            $attempt = PaymentAttempt::create([
                'checkout_intent_id' => $i->id, 'method' => $method, 'provider' => 'mock', 'provider_txn_id' => $txn,
                'amount_minor' => $i->total_minor, 'currency' => $i->currency, 'status' => 'pending',
            ]);
            $i->update(['status' => 'pending']);
            return $attempt;
        });
    }

    /**
     * Verifies a provider transaction against the provider's own record (never the webhook body) and releases the order.
     * Intent and attempt rows are locked, so concurrent or replayed webhooks cannot create a second order.
     *
     * @return array{outcome:string, reason?:string, order_id?:int}
     */
    public function confirm(string $txnId): array
    {
        return DB::transaction(function () use ($txnId) {
            $attempt = PaymentAttempt::where('provider_txn_id', $txnId)->lockForUpdate()->first();
            $provider = GatewayTransaction::where('txn_id', $txnId)->first();
            if (! $attempt || ! $provider) return ['outcome' => 'ignored', 'reason' => 'unknown transaction'];
            $intent = CheckoutIntent::whereKey($attempt->checkout_intent_id)->lockForUpdate()->first();

            if ($attempt->status === 'verified') return ['outcome' => 'already_released', 'order_id' => $intent->order_id];
            if ($provider->status === 'pending') return ['outcome' => 'pending'];
            if ($provider->status === 'failed') {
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

            if ($provider->merchant_id !== config('payments.merchant_id') || $provider->reference !== $intent->reference
                || $provider->currency !== $intent->currency || (int) $provider->amount_minor !== (int) $intent->total_minor) {
                return $hold('amount_mismatch', sprintf('Provider reported %s %.2f, expected %s %.2f', $provider->currency, $provider->amount_minor / 100, $intent->currency, $intent->total_minor / 100));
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
    }
}
