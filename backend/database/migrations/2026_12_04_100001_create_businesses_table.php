<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('businesses', function (Blueprint $t) {
            $t->id();
            $t->string('name');
            $t->string('slug')->unique();
            $t->string('type')->default('restaurant'); // restaurant | cafe | retail
            $t->string('phone')->nullable();
            $t->string('city')->nullable();
            $t->string('plan')->default('trial'); // trial | monthly | yearly
            $t->timestamp('trial_ends_at')->nullable();
            $t->timestamps();
        });

        Schema::table('users', function (Blueprint $t) {
            $t->foreignId('business_id')->nullable()->after('id')->constrained()->nullOnDelete();
            $t->string('role')->default('owner')->after('password'); // owner | manager | cashier | waiter | kitchen | pickup | stock | accountant (see App\Support\Roles)
            $t->string('phone')->nullable()->after('role');
        });

        Schema::create('storefronts', function (Blueprint $t) {
            $t->id();
            $t->foreignId('business_id')->unique()->constrained()->cascadeOnDelete();
            $t->string('logo_url')->nullable();
            $t->string('header_image_url')->nullable();
            $t->string('primary_color', 9)->default('#0c513f');
            $t->string('heading_font')->default('sans'); // sans | serif | mono
            $t->boolean('is_published')->default(true);
            $t->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('storefronts');
        Schema::table('users', function (Blueprint $t) {
            $t->dropConstrainedForeignId('business_id');
            $t->dropColumn(['role', 'phone']);
        });
        Schema::dropIfExists('businesses');
    }
};
