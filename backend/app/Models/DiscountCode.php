<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class DiscountCode extends Model
{
    protected $fillable = ['business_id', 'code', 'percent', 'amount', 'active', 'max_uses', 'used_count', 'expires_at'];

    protected function casts(): array
    {
        return ['active' => 'boolean', 'amount' => 'decimal:2', 'expires_at' => 'datetime'];
    }

    public function isUsable(): bool
    {
        return $this->active
            && (! $this->expires_at || $this->expires_at->isFuture())
            && ($this->max_uses === null || $this->used_count < $this->max_uses);
    }

    /** Discount in GH₵ for a given subtotal. */
    public function discountFor(float $subtotal): float
    {
        $d = $this->percent ? $subtotal * $this->percent / 100 : (float) $this->amount;
        return round(min($d, $subtotal), 2);
    }
}
