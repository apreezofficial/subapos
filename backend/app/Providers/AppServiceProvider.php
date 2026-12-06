<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use App\Events\OutboxEventPublished;
use App\Models\Order;
use App\Services\PusherNotifier;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // A paid order reaches open dashboards and staff phones through Pusher.
        Event::listen(OutboxEventPublished::class, function (OutboxEventPublished $e) {
            if ($e->outbox->type !== 'order.paid') return;
            $order = Order::find($e->outbox->payload['order_id'] ?? 0);
            if ($order) app(PusherNotifier::class)->orderPaid($order);
        });

        // Per-minute limits per IP. RATE_LIMIT_MULTIPLIER scales them for load or end-to-end tests.
        $mult = max(1, (int) env('RATE_LIMIT_MULTIPLIER', 1));
        foreach (['login' => 10, 'approvals' => 10, 'spin' => 20, 'checkout' => 20, 'handover' => 20, 'codes' => 30, 'pay' => 30, 'verify' => 30] as $name => $per) {
            RateLimiter::for($name, fn (Request $r) => Limit::perMinute($per * $mult)->by($name.'|'.$r->ip()));
        }
    }
}
