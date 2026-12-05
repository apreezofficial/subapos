<?php

namespace App\Console\Commands;

use App\Services\OutboxPublisher;
use Illuminate\Console\Command;

class PublishOutbox extends Command
{
    protected $signature = 'outbox:publish {--limit=100}';
    protected $description = 'Publish unpublished outbox events (paid orders) to their listeners, retrying failures next run';

    public function handle(OutboxPublisher $publisher): int
    {
        $r = $publisher->run((int) $this->option('limit'));
        $this->info("published {$r['published']}, failed {$r['failed']}");

        return $r['failed'] ? self::FAILURE : self::SUCCESS;
    }
}
