<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class FloorTable extends Model
{
    public const STATES = ['available', 'reserved', 'occupied', 'cleaning', 'unavailable'];

    protected $guarded = [];
}
