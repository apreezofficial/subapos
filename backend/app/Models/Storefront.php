<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Storefront extends Model
{
    protected $fillable = ['business_id', 'logo_url', 'header_image_url', 'primary_color', 'heading_font', 'is_published', 'draft', 'published_at', 'about_text', 'highlights', 'address', 'map_link', 'visit_note', 'game_title', 'game_text', 'game_sound'];

    protected function casts(): array
    {
        return ['is_published' => 'boolean', 'draft' => 'array', 'published_at' => 'datetime', 'highlights' => 'array', 'game_sound' => 'boolean'];
    }

    public function business(): BelongsTo { return $this->belongsTo(Business::class); }
}
