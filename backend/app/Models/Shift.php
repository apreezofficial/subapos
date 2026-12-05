<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Shift extends Model
{
    protected $guarded = [];

    protected function casts(): array
    {
        return ['opened_at' => 'datetime', 'closed_at' => 'datetime'];
    }

    public function movements(): HasMany { return $this->hasMany(CashMovement::class); }

    /** Float + cash sales + cash in - cash out. */
    public function expectedMinor(): int
    {
        $in = (int) $this->movements()->where('type', 'in')->sum('amount_minor');
        $out = (int) $this->movements()->where('type', 'out')->sum('amount_minor');
        return $this->float_minor + $this->cash_sales_minor + $in - $out;
    }
}
