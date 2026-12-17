<?php

return [
    // Which gateway takes payments: "paystack" (real) or "mock" (local sandbox with a fake provider).
    // Publish the outbox right after a payment is released (instant alerts). The scheduler still retries anything that failed.
    'publish_outbox_inline' => env('PUBLISH_OUTBOX_INLINE', true),

    'provider' => env('PAYMENTS_PROVIDER', 'mock'),

    // Mock provider only
    'merchant_id' => env('PAYMENT_MERCHANT_ID', 'MERCH-PASTA-DEMO'),
    'webhook_secret' => env('PAYMENT_WEBHOOK_SECRET', 'dev-only-webhook-secret-change-me'),

    'intent_ttl_minutes' => 15,
    // Discounts above this percentage need an owner or manager.
    'discount_limit_percent' => 10,

    'paystack' => [
        // Secret key (sk_test_... or sk_live_...). Never commit it. It signs API calls and (legacy) webhook signatures.
        'secret_key' => env('PAYSTACK_SECRET_KEY'),
        // Optional webhook signing secret (whsec_...) for the newer timestamped Paystack-Signature header.
        'webhook_secret' => env('PAYSTACK_WEBHOOK_SECRET'),
        'base_url' => env('PAYSTACK_BASE_URL', 'https://api.paystack.co'),
        // Where Paystack sends the customer afterwards. {slug} and {public_id} are filled in. It appends ?reference=...
        'callback_url' => env('PAYSTACK_CALLBACK_URL', 'http://localhost:3000/s/{slug}/pay/{public_id}'),
        'channels' => ['mobile_money', 'card'],
        // Paystack requires an email. Customers without one get a placeholder on this domain (no mail is expected there).
        'placeholder_email_domain' => env('PAYSTACK_PLACEHOLDER_EMAIL_DOMAIN', 'pastapos.com'),
        // Optional extra check: only accept webhooks from Paystack's published IPs.
        'verify_ips' => (bool) env('PAYSTACK_VERIFY_IPS', false),
        'webhook_ips' => ['52.31.139.75', '52.49.173.169', '52.214.14.220'],
        'webhook_tolerance_seconds' => 300,
    ],
];
