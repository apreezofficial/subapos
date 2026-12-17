<?php

return [
    // Days after a trial ends during which orders are still accepted.
    'grace_days' => (int) env('SUBSCRIPTION_GRACE_DAYS', 7),
];
