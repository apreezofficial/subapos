<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PaymentException extends Model
{
    protected $guarded = [];

    protected function casts(): array
    {
        return ['resolved' => 'boolean'];
    }

    public function intent(): BelongsTo { return $this->belongsTo(CheckoutIntent::class, 'checkout_intent_id'); }
}
