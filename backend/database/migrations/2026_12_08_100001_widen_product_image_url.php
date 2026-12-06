<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Dish photos uploaded from the dashboard are stored as small data URLs, which do not fit in a 255-character column.
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('products', fn (Blueprint $t) => $t->text('image_url')->nullable()->change());
    }

    public function down(): void
    {
        Schema::table('products', fn (Blueprint $t) => $t->string('image_url')->nullable()->change());
    }
};
