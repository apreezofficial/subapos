<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Ingredient extends Model
{
    protected $guarded = [];

    protected function casts(): array
    {
        return ['stock_qty' => 'decimal:3', 'low_at' => 'decimal:3', 'is_active' => 'boolean'];
    }

    public function isLow(): bool
    {
        return $this->low_at !== null && (float) $this->stock_qty <= (float) $this->low_at;
    }
}
