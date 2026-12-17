<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Order extends Model
{
    public const STATUS_FLOW = ['placed', 'preparing', 'ready', 'picked_up'];

    protected $fillable = [
        'business_id', 'branch_id', 'customer_id', 'created_by', 'code', 'channel', 'table_label', 'customer_name', 'customer_phone',
        'fulfilment', 'payment_method', 'payment_status', 'status', 'note', 'subtotal', 'points_used', 'discount_total', 'total',
        'checkout_intent_id', 'total_minor', 'tax_minor', 'tax_lines', 'refunded_minor', 'collection_code', 'paid_at', 'tag', 'handed_over_at', 'handed_over_by',
    ];

    protected function casts(): array
    {
        return ['tax_lines' => 'array', 'subtotal' => 'decimal:2', 'discount_total' => 'decimal:2', 'total' => 'decimal:2', 'paid_at' => 'datetime', 'handed_over_at' => 'datetime'];
    }

    public function items(): HasMany { return $this->hasMany(OrderItem::class); }
    public function tickets(): HasMany { return $this->hasMany(OrderTicket::class); }
    public function customer(): BelongsTo { return $this->belongsTo(Customer::class); }
    public function business(): BelongsTo { return $this->belongsTo(Business::class); }
    public function checkoutIntent(): BelongsTo { return $this->belongsTo(CheckoutIntent::class); }

    /** Placed until a station starts, Preparing while any station is working, Ready only when every station is ready. */
    public function statusFromTickets(): string
    {
        $t = $this->tickets()->get();
        if ($t->isEmpty()) return $this->status;
        if ($t->every(fn ($x) => $x->status === 'ready')) return 'ready';
        if ($t->contains(fn ($x) => $x->status !== 'queued')) return 'preparing';
        return 'placed';
    }

    public function nextStatus(): ?string
    {
        $i = array_search($this->status, self::STATUS_FLOW, true);
        return $i === false ? null : (self::STATUS_FLOW[$i + 1] ?? null);
    }
}
