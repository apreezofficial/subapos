<?php

namespace App\Events;

use App\Models\OutboxEvent;

/** Fired for every outbox row. Hook the kitchen display, notifications and websockets onto this event. */
class OutboxEventPublished
{
    public function __construct(public OutboxEvent $outbox) {}
}
