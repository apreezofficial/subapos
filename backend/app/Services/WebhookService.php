<?php

namespace App\Services;

use App\Models\WebhookEvent;
use Illuminate\Database\UniqueConstraintViolationException;

class WebhookService
{
    public function __construct(private PaymentService $payments) {}

    public static function sign(string $raw): string
    {
        return hash_hmac('sha256', $raw, (string) config('payments.webhook_secret'));
    }

    /**
     * Authenticates a provider webhook, drops duplicates by event id, then verifies the payment against the provider's record.
     *
     * @return array{0:int, 1:array<string,mixed>} [http status, body]
     */
    public function handle(string $raw, ?string $signature): array
    {
        if (! $signature || ! hash_equals(self::sign($raw), $signature)) return [401, ['error' => 'invalid signature']];
        $ev = json_decode($raw, true);
        if (! is_array($ev) || empty($ev['eventId']) || empty($ev['txnId'])) return [400, ['error' => 'bad payload']];

        try {
            WebhookEvent::create(['event_id' => $ev['eventId']]);
        } catch (UniqueConstraintViolationException) {
            return [200, ['ok' => true, 'duplicate' => true]];
        }

        return [200, ['ok' => true] + $this->payments->confirm((string) $ev['txnId'])];
    }
}
