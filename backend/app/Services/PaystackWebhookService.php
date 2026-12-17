<?php

namespace App\Services;

use App\Models\WebhookEvent;

/**
 * Paystack webhooks. Paystack only sends charge.success, retries unacknowledged events for 72 hours, and resending is not
 * idempotent, so the handler is safe to run any number of times. The body is only used to find the transaction: the payment
 * is then verified with a live call to Paystack before anything is released.
 */
class PaystackWebhookService
{
    public function __construct(private PaymentService $payments, private DisputeService $disputes) {}

    /** Newer scheme: "Paystack-Signature: t=...,v1=<kid>:<hex>" = HMAC-SHA512 of "t.rawBody" with the whsec_ secret, within a time window. */
    public static function validTimestamped(string $raw, string $header, string $secret, ?int $now = null): bool
    {
        $t = null;
        $sigs = [];
        foreach (explode(',', $header) as $part) {
            $part = trim($part);
            if (str_starts_with($part, 't=')) {
                if ($t !== null || ! ctype_digit(substr($part, 2))) return false;
                $t = (int) substr($part, 2);
            } elseif (str_starts_with($part, 'v1=') && str_contains($part, ':')) {
                $sigs[] = substr(strstr(substr($part, 3), ':'), 1);
            }
        }
        if ($t === null || ! $sigs) return false;
        if (abs(($now ?? time()) - $t) > (int) config('payments.paystack.webhook_tolerance_seconds', 300)) return false; // replayed or stale

        $expected = hash_hmac('sha512', $t.'.'.$raw, $secret);
        foreach ($sigs as $s) if (hash_equals($expected, strtolower($s))) return true;

        return false;
    }

    /** Legacy scheme: "x-paystack-signature" = HMAC-SHA512 of the raw body with the secret key. */
    public static function validLegacy(string $raw, string $header, string $secretKey): bool
    {
        return hash_equals(hash_hmac('sha512', $raw, $secretKey), strtolower($header));
    }

    /**
     * Dispute events. The dispute is recorded and finance is told; nothing about the order or payment is rewritten.
     * Paystack's resolution wording is mapped conservatively (only a clearly merchant-favourable one counts as won), and an
     * owner can correct the outcome by hand.
     *
     * @return array{0:int, 1:array<string,mixed>}
     */
    private function dispute(array $ev): array
    {
        $data = $ev['data'] ?? [];
        $ref = $data['transaction']['reference'] ?? $data['reference'] ?? null;
        $id = isset($data['id']) ? 'paystack:'.$data['id'] : null;
        $attempt = is_string($ref) ? $this->disputes->attemptFor($ref) : null;
        if (! $attempt) return [200, ['ok' => true, 'ignored' => 'unknown transaction']];

        if ($ev['event'] === 'charge.dispute.create') {
            $amount = (int) ($data['transaction']['amount'] ?? $data['refund_amount'] ?? $attempt->amount_minor);
            $this->disputes->open($attempt, $amount, (string) ($data['category'] ?? $data['reason'] ?? 'Chargeback'), 'paystack', $id, null, isset($data['due_at']) ? \Illuminate\Support\Carbon::parse($data['due_at']) : null);
        } else {
            $d = \App\Models\PaymentDispute::where('business_id', $attempt->intent->business_id)->where('provider_ref', $id)->first();
            if ($d && in_array($d->status, ['open', 'evidence_submitted'], true)) {
                $resolution = strtolower((string) ($data['resolution'] ?? ''));
                $this->disputes->resolve($d, str_contains($resolution, 'declin') || str_contains($resolution, 'won'), 'Paystack: '.($data['resolution'] ?? 'resolved'), null);
            }
        }

        return [200, ['ok' => true, 'dispute' => $ev['event']]];
    }

    /** @return array{0:int, 1:array<string,mixed>} [http status, body] */
    public function handle(string $raw, ?string $ip, ?string $legacySig, ?string $timestampedSig): array
    {
        $secretKey = (string) config('payments.paystack.secret_key');
        if ($secretKey === '') return [503, ['error' => 'payments not configured']]; // never accept unsigned input

        if (config('payments.paystack.verify_ips') && ! in_array($ip, (array) config('payments.paystack.webhook_ips'), true)) {
            return [403, ['error' => 'unknown sender']];
        }

        $whsec = (string) config('payments.paystack.webhook_secret');
        $ok = ($timestampedSig && $whsec !== '')
            ? self::validTimestamped($raw, $timestampedSig, $whsec)
            : ($legacySig && self::validLegacy($raw, $legacySig, $secretKey));
        if (! $ok) return [401, ['error' => 'invalid signature']];

        $ev = json_decode($raw, true);
        if (! is_array($ev) || empty($ev['event'])) return [400, ['error' => 'bad payload']];
        if (in_array($ev['event'], ['charge.dispute.create', 'charge.dispute.resolve'], true)) return $this->dispute($ev);
        if ($ev['event'] !== 'charge.success') return [200, ['ok' => true, 'ignored' => $ev['event']]];

        $reference = $ev['data']['reference'] ?? null;
        if (! is_string($reference) || $reference === '') return [400, ['error' => 'missing reference']];

        // confirm() is idempotent, so a retry or resend can never create a second order.
        $result = $this->payments->confirm($reference);
        WebhookEvent::firstOrCreate(['event_id' => 'paystack:charge.success:'.($ev['data']['id'] ?? $reference)]);

        // If we could not verify (Paystack unreachable) or it is not settled yet, answer with an error so Paystack retries later.
        if ($result['outcome'] === 'pending') return [503, ['ok' => false] + $result];

        return [200, ['ok' => true] + $result];
    }
}
