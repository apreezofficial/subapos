<?php

namespace App\Services;

use App\Events\OutboxEventPublished;
use App\Models\OutboxEvent;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

/**
 * Publishes outbox rows written in the same transaction as the paid order. A row is marked published only after its
 * listeners succeed, so a failure is retried on the next run instead of being lost.
 */
class OutboxPublisher
{
    /** @return array{published:int, failed:int} */
    public function run(int $limit = 100): array
    {
        $published = $failed = 0;
        $ids = OutboxEvent::whereNull('published_at')->orderBy('id')->limit($limit)->pluck('id');

        foreach ($ids as $id) {
            try {
                DB::transaction(function () use ($id) {
                    $e = OutboxEvent::whereKey($id)->whereNull('published_at')->lockForUpdate()->first();
                    if (! $e) return; // another worker got there first
                    event(new OutboxEventPublished($e));
                    $e->update(['published_at' => now()]);
                });
                $published++;
            } catch (\Throwable $ex) {
                $failed++;
                Log::warning('outbox publish failed', ['id' => $id, 'error' => $ex->getMessage()]);
            }
        }

        return compact('published', 'failed');
    }
}
