<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('products', function (Blueprint $t) {
            $t->string('station')->default('pots')->after('barcode');
            $t->unique(['business_id', 'barcode']); // a barcode maps to one item per business (nulls are allowed many times)
        });

        Schema::create('order_tickets', function (Blueprint $t) {
            $t->id();
            $t->foreignId('order_id')->constrained()->cascadeOnDelete();
            $t->string('station');
            $t->string('status')->default('queued'); // queued | preparing | ready
            $t->json('lines');                        // [{name, qty}]
            $t->timestamp('started_at')->nullable();
            $t->timestamp('ready_at')->nullable();
            $t->timestamps();
            $t->unique(['order_id', 'station']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('order_tickets');
        Schema::table('products', function (Blueprint $t) {
            $t->dropUnique(['business_id', 'barcode']);
            $t->dropColumn('station');
        });
    }
};
