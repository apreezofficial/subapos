<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

use Illuminate\Support\Facades\Schedule;

// Reliably hand paid orders to the kitchen display / notification listeners.
Schedule::command('outbox:publish')->everyMinute()->withoutOverlapping();

// Paystack only sends webhooks for successful payments, so poll the unresolved ones as a safety net.
Schedule::command('payments:reconcile')->everyFiveMinutes()->withoutOverlapping();
