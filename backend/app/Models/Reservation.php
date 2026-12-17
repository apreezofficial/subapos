<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Reservation extends Model
{
    /** Statuses that hold a table. */
    public const ACTIVE = ['requested', 'confirmed', 'arrived'];

    protected $guarded = [];
    protected $hidden = ['public_token'];

    protected function casts(): array { return ['starts_at' => 'datetime', 'ends_at' => 'datetime']; }

    public function business(): BelongsTo { return $this->belongsTo(Business::class); }

    public function table(): BelongsTo { return $this->belongsTo(FloorTable::class, 'floor_table_id'); }
}
