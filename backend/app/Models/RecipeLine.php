<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class RecipeLine extends Model
{
    protected $guarded = [];

    protected function casts(): array { return ['quantity' => 'decimal:4']; }

    public function ingredient(): \Illuminate\Database\Eloquent\Relations\BelongsTo { return $this->belongsTo(Ingredient::class); }
}
