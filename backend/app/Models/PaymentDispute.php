<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PaymentDispute extends Model
{
    protected $guarded = [];

    protected function casts(): array { return ['due_at' => 'datetime', 'resolved_at' => 'datetime']; }

    public function order(): \Illuminate\Database\Eloquent\Relations\BelongsTo { return $this->belongsTo(Order::class); }
    public function attempt(): \Illuminate\Database\Eloquent\Relations\BelongsTo { return $this->belongsTo(PaymentAttempt::class, 'payment_attempt_id'); }
}
