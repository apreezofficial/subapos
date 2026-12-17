<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class BillingInvoice extends Model
{
    protected $guarded = [];

    protected function casts(): array
    {
        return ['paid_at' => 'datetime', 'period_start' => 'date', 'period_end' => 'date', 'due_at' => 'date'];
    }

    public function business(): BelongsTo { return $this->belongsTo(Business::class); }
}
