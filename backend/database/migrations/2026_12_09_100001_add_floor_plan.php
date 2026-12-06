<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Floor plan: each table has a position and shape on a 1000 x 640 canvas, and a restaurant can draw non-table areas (bar, kitchen, entrance).
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('floor_tables', function (Blueprint $t) {
            $t->smallInteger('x')->nullable();
            $t->smallInteger('y')->nullable();
            $t->smallInteger('w')->default(100);
            $t->smallInteger('h')->default(100);
            $t->string('shape')->default('square'); // square | round | wide
        });
        Schema::table('businesses', fn (Blueprint $t) => $t->json('floor_decor')->nullable());
    }

    public function down(): void
    {
        Schema::table('floor_tables', fn (Blueprint $t) => $t->dropColumn(['x', 'y', 'w', 'h', 'shape']));
        Schema::table('businesses', fn (Blueprint $t) => $t->dropColumn('floor_decor'));
    }
};
