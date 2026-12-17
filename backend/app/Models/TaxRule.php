<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class TaxRule extends Model
{
    protected $guarded = [];

    protected function casts(): array
    {
        return ['inclusive' => 'boolean', 'effective_from' => 'date', 'effective_to' => 'date'];
    }

    public function scopeInForce($q, ?\Carbon\Carbon $on = null)
    {
        $day = ($on ?? now())->toDateString();

        return $q->whereDate('effective_from', '<=', $day)->where(fn ($w) => $w->whereNull('effective_to')->orWhereDate('effective_to', '>=', $day));
    }
}
