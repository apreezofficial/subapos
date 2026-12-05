<?php

namespace App\Services\Gateways;

/** What the payment provider itself says about a transaction. Verification trusts this, never the webhook body. */
final class ProviderRecord
{
    public function __construct(
        public readonly string $status,        // pending | success | failed
        public readonly int $amountMinor = 0,
        public readonly string $currency = '',
        public readonly bool $matchesIntent = false, // merchant/reference (and our metadata) belong to this checkout
        public readonly bool $unreachable = false,   // could not ask the provider; never release on this
    ) {}

    public static function unreachable(): self
    {
        return new self('pending', unreachable: true);
    }
}
