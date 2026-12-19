<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        // Off until the owner turns the Spin-It game on in Settings.
        Schema::table('businesses', fn (Blueprint $t) => $t->boolean('spin_enabled')->default(false));
    }

    public function down(): void
    {
        Schema::table('businesses', fn (Blueprint $t) => $t->dropColumn('spin_enabled'));
    }
};
