<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('branches', function (Blueprint $t) {
            $t->id();
            $t->foreignId('business_id')->constrained()->cascadeOnDelete();
            $t->string('name');
            $t->string('address')->nullable();
            $t->boolean('is_default')->default(false);
            $t->boolean('is_active')->default(true);
            $t->timestamps();
            $t->unique(['business_id', 'name']);
        });

        Schema::table('users', function (Blueprint $t) {
            $t->boolean('is_active')->default(true)->after('role');
            $t->foreignId('branch_id')->nullable()->after('business_id')->constrained('branches')->nullOnDelete(); // null = every branch
        });
        Schema::table('orders', fn (Blueprint $t) => $t->foreignId('branch_id')->nullable()->after('business_id')->constrained('branches')->nullOnDelete());
        Schema::table('shifts', fn (Blueprint $t) => $t->foreignId('branch_id')->nullable()->after('business_id')->constrained('branches')->nullOnDelete());
        Schema::table('checkout_intents', fn (Blueprint $t) => $t->foreignId('branch_id')->nullable()->after('business_id')->constrained('branches')->nullOnDelete());

        Schema::create('staff_invitations', function (Blueprint $t) {
            $t->id();
            $t->foreignId('business_id')->constrained()->cascadeOnDelete();
            $t->foreignId('branch_id')->nullable()->constrained('branches')->nullOnDelete();
            $t->foreignId('invited_by')->nullable()->constrained('users')->nullOnDelete();
            $t->string('name')->nullable();
            $t->string('email');
            $t->string('role');
            $t->string('token_hash', 64)->unique(); // only the hash is stored; the link is shown once
            $t->timestamp('expires_at');
            $t->timestamp('accepted_at')->nullable();
            $t->timestamp('revoked_at')->nullable();
            $t->timestamps();
            $t->index(['business_id', 'email']);
        });

        // Every existing business gets one default branch, and its orders and shifts belong to it.
        foreach (DB::table('businesses')->pluck('id') as $id) {
            $branch = DB::table('branches')->insertGetId(['business_id' => $id, 'name' => 'Main', 'is_default' => true, 'is_active' => true, 'created_at' => now(), 'updated_at' => now()]);
            DB::table('orders')->where('business_id', $id)->update(['branch_id' => $branch]);
            DB::table('shifts')->where('business_id', $id)->update(['branch_id' => $branch]);
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('staff_invitations');
        Schema::table('checkout_intents', fn (Blueprint $t) => $t->dropConstrainedForeignId('branch_id'));
        Schema::table('shifts', fn (Blueprint $t) => $t->dropConstrainedForeignId('branch_id'));
        Schema::table('orders', fn (Blueprint $t) => $t->dropConstrainedForeignId('branch_id'));
        Schema::table('users', function (Blueprint $t) {
            $t->dropConstrainedForeignId('branch_id');
            $t->dropColumn('is_active');
        });
        Schema::dropIfExists('branches');
    }
};
