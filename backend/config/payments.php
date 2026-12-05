<?php

return [
    // mock = sandbox provider for local/staging. Set to "live" once a licensed provider adapter is configured.
    'mode' => env('PAYMENTS_MODE', 'mock'),
    'merchant_id' => env('PAYMENT_MERCHANT_ID', 'MERCH-PASTA-DEMO'),
    'webhook_secret' => env('PAYMENT_WEBHOOK_SECRET', 'dev-only-webhook-secret-change-me'),
    'intent_ttl_minutes' => 15,
    // Discounts above this percentage need an owner or manager.
    'discount_limit_percent' => 10,
];
