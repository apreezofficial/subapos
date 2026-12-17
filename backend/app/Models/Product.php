<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Product extends Model
{
    protected $fillable = ['business_id', 'category_id', 'name', 'description', 'price', 'image_url', 'is_extra', 'is_available', 'stock', 'barcode', 'station', 'sort_order'];

    protected function casts(): array
    {
        return ['price' => 'decimal:2', 'is_extra' => 'boolean', 'is_available' => 'boolean'];
    }

    public function recipe(): \Illuminate\Database\Eloquent\Relations\HasMany { return $this->hasMany(RecipeLine::class); }

    public function category(): BelongsTo { return $this->belongsTo(Category::class); }
}
