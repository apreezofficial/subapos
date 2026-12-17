<?php

return [
    // The platform console needs two-step sign-in. Switch off only for local development.
    'platform_required' => (bool) env('MFA_PLATFORM_REQUIRED', true),
    'issuer' => env('MFA_ISSUER', 'PastaPOS'),
];
