<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('storefronts', function (Blueprint $t) {
            $t->text('about_text')->nullable();          // "About us" on the storefront
            $t->json('highlights')->nullable();          // short "why come to us" points
            $t->string('address', 255)->nullable();      // "Visit us"
            $t->string('map_link', 500)->nullable();     // Google Maps or similar link
            $t->string('visit_note', 500)->nullable();   // parking, entrance, anything helpful
            $t->string('game_title', 80)->nullable();    // Spin-to-win title
            $t->string('game_text', 300)->nullable();    // Spin-to-win invitation
            $t->boolean('game_sound')->default(true);    // play the wheel sounds
        });
    }

    public function down(): void
    {
        Schema::table('storefronts', fn (Blueprint $t) => $t->dropColumn(['about_text', 'highlights', 'address', 'map_link', 'visit_note', 'game_title', 'game_text', 'game_sound']));
    }
};
