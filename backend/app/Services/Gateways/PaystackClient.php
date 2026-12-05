<?php

namespace App\Services\Gateways;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Support\Facades\Http;

/** Thin wrapper over the Paystack REST API. Amounts are in the currency's subunit (pesewas for GHS). */
class PaystackClient
{
    public function enabled(): bool
    {
        return (bool) config('payments.paystack.secret_key');
    }

    private function http(): PendingRequest
    {
        return Http::baseUrl(rtrim((string) config('payments.paystack.base_url'), '/'))
            ->withToken((string) config('payments.paystack.secret_key'))
            ->acceptJson()->asJson()->timeout(15);
    }

    /**
     * Creates a hosted checkout. Returns data.authorization_url, data.access_code and data.reference.
     *
     * @param list<string> $channels
     * @param array<string,mixed> $metadata
     * @return array<string,mixed>
     */
    public function initialize(string $email, int $amountMinor, string $currency, string $reference, array $channels, string $callbackUrl, array $metadata): array
    {
        return $this->send(fn () => $this->http()->post('/transaction/initialize', [
            'email' => $email, 'amount' => (string) $amountMinor, 'currency' => $currency, 'reference' => $reference,
            'channels' => $channels, 'callback_url' => $callbackUrl, 'metadata' => json_encode($metadata),
        ]));
    }

    /** @return array<string,mixed> the `data` object. data.status is the transaction status (not the API call status). */
    public function verify(string $reference): array
    {
        return $this->send(fn () => $this->http()->retry(2, 250, throw: false)->get('/transaction/verify/'.rawurlencode($reference)));
    }

    /**
     * Starts a refund (it begins as "pending"). The unique refund reference makes a retry safe: a duplicate is a 409.
     *
     * @return array<string,mixed>
     */
    public function refund(string $transactionReference, int $amountMinor, string $refundReference, ?string $merchantNote = null): array
    {
        return $this->send(fn () => $this->http()->post('/refund', array_filter([
            'transaction' => $transactionReference, 'amount' => $amountMinor, 'reference' => $refundReference, 'merchant_note' => $merchantNote,
        ], fn ($v) => $v !== null)), accept409: true);
    }

    /** @return array<string,mixed> */
    private function send(callable $call, bool $accept409 = false): array
    {
        try {
            $res = $call();
        } catch (ConnectionException $e) {
            throw new PaystackException('Could not reach Paystack: '.$e->getMessage());
        }

        if ($accept409 && $res->status() === 409) return ['status' => 'pending', 'duplicate' => true];
        // The top-level `status` says whether the API call worked; the transaction status lives in data.status.
        if (! $res->successful() || $res->json('status') !== true) {
            throw new PaystackException((string) ($res->json('message') ?? 'Paystack request failed'), $res->status());
        }

        return (array) $res->json('data', []);
    }
}
