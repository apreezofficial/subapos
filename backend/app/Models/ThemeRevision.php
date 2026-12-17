<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ThemeRevision extends Model
{
    public const UPDATED_AT = null;
    protected $guarded = [];

    protected function casts(): array { return ['snapshot' => 'array']; }
}
