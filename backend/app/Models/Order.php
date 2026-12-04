<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Order extends Model
{
    public const STATUS_FLOW = ['placed', 'preparing', 'ready', 'picked_up'];

    protected $fillable = [
        'business_id', 'customer_id', 'created_by', 'code', 'channel', 'table_label', 'customer_name', 'customer_phone',
        'fulfilment', 'payment_method', 'payment_status', 'status', 'note', 'subtotal', 'points_used', 'discount_total', 'total',
    ];

    protected function casts(): array
    {
        return ['subtotal' => 'decimal:2', 'discount_total' => 'decimal:2', 'total' => 'decimal:2'];
    }

    public function items(): HasMany { return $this->hasMany(OrderItem::class); }
    public function customer(): BelongsTo { return $this->belongsTo(Customer::class); }
    public function business(): BelongsTo { return $this->belongsTo(Business::class); }

    public function nextStatus(): ?string
    {
        $i = array_search($this->status, self::STATUS_FLOW, true);
        return $i === false ? null : (self::STATUS_FLOW[$i + 1] ?? null);
    }
}
