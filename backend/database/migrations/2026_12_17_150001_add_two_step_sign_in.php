<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('users', function (Blueprint $t) {
            $t->text('mfa_secret')->nullable();                 // encrypted; set while enrolling, live once mfa_enabled_at is set
            $t->timestamp('mfa_enabled_at')->nullable();
            $t->json('mfa_recovery_codes')->nullable();         // hashes only
            $t->unsignedBigInteger('mfa_last_step')->nullable(); // the last 30-second step accepted, so a code cannot be used twice
        });
    }

    public function down(): void
    {
        Schema::table('users', fn (Blueprint $t) => $t->dropColumn(['mfa_secret', 'mfa_enabled_at', 'mfa_recovery_codes', 'mfa_last_step']));
    }
};
