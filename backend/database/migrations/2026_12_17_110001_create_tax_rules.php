<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('tax_rules', function (Blueprint $t) {
            $t->id();
            $t->foreignId('business_id')->constrained()->cascadeOnDelete();
            $t->string('name', 60);                       // e.g. VAT
            $t->unsignedInteger('rate_bps');              // 1500 = 15.00%
            $t->boolean('inclusive')->default(true);      // true: prices already include it; false: it is added at checkout
            $t->date('effective_from');
            $t->date('effective_to')->nullable();         // null = still in force
            $t->timestamps();
            $t->index(['business_id', 'effective_from']);
        });
        Schema::table('checkout_intents', function (Blueprint $t) {
            $t->unsignedInteger('tax_minor')->default(0);
            $t->json('tax_lines')->nullable();            // snapshot of what was applied: name, rate, inclusive, amount
        });
        Schema::table('orders', function (Blueprint $t) {
            $t->unsignedInteger('tax_minor')->default(0);
            $t->json('tax_lines')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('orders', fn (Blueprint $t) => $t->dropColumn(['tax_minor', 'tax_lines']));
        Schema::table('checkout_intents', fn (Blueprint $t) => $t->dropColumn(['tax_minor', 'tax_lines']));
        Schema::dropIfExists('tax_rules');
    }
};
