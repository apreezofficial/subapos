<?php

namespace App\Console\Commands;

use App\Services\PaymentService;
use Illuminate\Console\Command;

class ReconcilePayments extends Command
{
    protected $signature = 'payments:reconcile {--older-than=2 : minutes}';
    protected $description = 'Verify unresolved Paystack attempts (missed webhooks, failed or abandoned payments)';

    public function handle(PaymentService $payments): int
    {
        $r = $payments->reconcilePending((int) $this->option('older-than'));
        $this->info("checked {$r['checked']}, released {$r['released']}, closed {$r['closed']}");

        return self::SUCCESS;
    }
}
