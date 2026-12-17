<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** One line of the stock ledger. Append-only: it can be created, never updated or deleted. */
class StockMovement extends Model
{
    public const UPDATED_AT = null;
    protected $guarded = [];

    protected function casts(): array { return ['quantity' => 'decimal:3', 'balance_after' => 'decimal:3']; }

    protected static function booted(): void
    {
        static::updating(fn () => throw new \LogicException('Stock movements are append-only.'));
        static::deleting(fn () => throw new \LogicException('Stock movements are append-only.'));
    }

    public function ingredient(): BelongsTo { return $this->belongsTo(Ingredient::class); }
}
