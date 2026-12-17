<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Storefront extends Model
{
    protected $fillable = ['business_id', 'logo_url', 'header_image_url', 'primary_color', 'heading_font', 'is_published', 'draft', 'published_at'];

    protected function casts(): array
    {
        return ['is_published' => 'boolean', 'draft' => 'array', 'published_at' => 'datetime'];
    }

    public function business(): BelongsTo { return $this->belongsTo(Business::class); }
}
