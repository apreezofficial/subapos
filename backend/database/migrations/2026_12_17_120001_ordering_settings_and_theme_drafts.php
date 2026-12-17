<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('businesses', function (Blueprint $t) {
            $t->boolean('orders_paused')->default(false);
            $t->json('opening_hours')->nullable();            // null = always open
            $t->string('timezone', 40)->default('Africa/Accra');
            $t->unsignedSmallInteger('prep_minutes')->default(20);
            $t->unsignedSmallInteger('max_active_orders')->nullable(); // null = no cap
        });
        Schema::table('storefronts', function (Blueprint $t) {
            $t->json('draft')->nullable();                     // unpublished changes: the live page is untouched until Publish
            $t->timestamp('published_at')->nullable();
        });
        Schema::create('theme_revisions', function (Blueprint $t) {
            $t->id();
            $t->foreignId('business_id')->constrained()->cascadeOnDelete();
            $t->json('snapshot');
            $t->string('label')->nullable();
            $t->foreignId('published_by')->nullable()->constrained('users')->nullOnDelete();
            $t->timestamp('created_at')->useCurrent();
            $t->index(['business_id', 'id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('theme_revisions');
        Schema::table('storefronts', fn (Blueprint $t) => $t->dropColumn(['draft', 'published_at']));
        Schema::table('businesses', fn (Blueprint $t) => $t->dropColumn(['orders_paused', 'opening_hours', 'timezone', 'prep_minutes', 'max_active_orders']));
    }
};
