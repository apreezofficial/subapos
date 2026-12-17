<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class CheckoutIntent extends Model
{
    protected $guarded = [];

    protected function casts(): array
    {
        return ['lines' => 'array', 'tax_lines' => 'array', 'expires_at' => 'datetime'];
    }

    public function business(): BelongsTo { return $this->belongsTo(Business::class); }
    public function attempts(): HasMany { return $this->hasMany(PaymentAttempt::class); }
    public function order(): BelongsTo { return $this->belongsTo(Order::class); }

    /** Marks an unpaid intent as expired once its time is up. A pending payment is left alone so a late success can still be handled. */
    public function refreshStatus(): static
    {
        if ($this->status === 'awaiting_payment' && $this->expires_at->isPast()) {
            $this->update(['status' => 'expired']);
        }
        return $this;
    }
}
