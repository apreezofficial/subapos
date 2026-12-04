<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Storefront extends Model
{
    protected $fillable = ['business_id', 'logo_url', 'header_image_url', 'primary_color', 'heading_font', 'is_published'];

    protected function casts(): array
    {
        return ['is_published' => 'boolean'];
    }

    public function business(): BelongsTo { return $this->belongsTo(Business::class); }
}
