<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SpinPrize extends Model
{
    protected $fillable = ['business_id', 'label', 'kind', 'value', 'weight'];

    protected function casts(): array
    {
        return ['value' => 'decimal:2'];
    }
}
