<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('floor_tables', function (Blueprint $t) {
            $t->id();
            $t->foreignId('business_id')->constrained()->cascadeOnDelete();
            $t->string('label');
            $t->string('zone')->default('Indoor');
            $t->unsignedSmallInteger('capacity')->default(4);
            $t->string('state')->default('available'); // available | reserved | occupied | cleaning | unavailable
            $t->unsignedInteger('version')->default(1); // optimistic concurrency: bumped on every change
            $t->timestamps();
            $t->unique(['business_id', 'label']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('floor_tables');
    }
};
