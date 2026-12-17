<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('businesses', function (Blueprint $t) {
            $t->boolean('reservations_enabled')->default(false);              // public booking requests are off until the restaurant turns them on
            $t->unsignedSmallInteger('reservation_lead_minutes')->default(60); // how far ahead a request must be
            $t->unsignedSmallInteger('reservation_max_days')->default(30);
            $t->unsignedSmallInteger('reservation_minutes')->default(90);      // how long a table is held
            $t->string('cancellation_policy', 500)->nullable();
        });

        Schema::create('reservations', function (Blueprint $t) {
            $t->id();
            $t->foreignId('business_id')->constrained()->cascadeOnDelete();
            $t->foreignId('branch_id')->nullable()->constrained('branches')->nullOnDelete();
            $t->foreignId('floor_table_id')->nullable()->constrained('floor_tables')->nullOnDelete();
            $t->string('name', 120);
            $t->string('phone', 30);
            $t->unsignedSmallInteger('party_size');
            $t->timestamp('starts_at');
            $t->timestamp('ends_at');
            $t->string('status', 12)->default('requested'); // requested | confirmed | arrived | completed | cancelled | no_show
            $t->string('notes', 500)->nullable();
            $t->string('source', 8)->default('staff');       // staff | public
            $t->string('public_token', 40)->unique();        // lets the guest see or cancel their own request
            $t->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $t->timestamps();
            $t->index(['business_id', 'starts_at']);
            $t->index(['floor_table_id', 'starts_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('reservations');
        Schema::table('businesses', fn (Blueprint $t) => $t->dropColumn(['reservations_enabled', 'reservation_lead_minutes', 'reservation_max_days', 'reservation_minutes', 'cancellation_policy']));
    }
};
