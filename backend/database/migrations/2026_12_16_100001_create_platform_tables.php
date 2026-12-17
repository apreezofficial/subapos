<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('plans', function (Blueprint $t) {
            $t->id();
            $t->string('key')->unique();                       // starter | growth | enterprise
            $t->string('name');
            $t->string('description')->nullable();
            $t->unsignedBigInteger('price_monthly_minor')->nullable(); // null until the product owner approves pricing (PRD section 6)
            $t->unsignedBigInteger('price_yearly_minor')->nullable();
            $t->unsignedSmallInteger('max_branches')->nullable();      // null = unlimited
            $t->json('features')->nullable();
            $t->boolean('is_active')->default(true);
            $t->timestamps();
        });

        Schema::table('businesses', function (Blueprint $t) {
            $t->string('plan_key')->default('starter')->after('plan');
            $t->string('status')->default('trial')->after('plan_key'); // trial | active | past_due | suspended | cancelled
            $t->timestamp('period_ends_at')->nullable()->after('trial_ends_at');
            $t->timestamp('suspended_at')->nullable();
            $t->string('suspended_reason')->nullable();
        });

        Schema::create('billing_invoices', function (Blueprint $t) {
            $t->id();
            $t->foreignId('business_id')->constrained()->cascadeOnDelete();
            $t->string('reference')->unique();
            $t->string('plan_key');
            $t->unsignedBigInteger('amount_minor');
            $t->string('currency', 3)->default('GHS');
            $t->string('status')->default('open'); // open | paid | void
            $t->date('period_start')->nullable();
            $t->date('period_end')->nullable();
            $t->date('due_at')->nullable();
            $t->timestamp('paid_at')->nullable();
            $t->string('note')->nullable();
            $t->timestamps();
            $t->index(['business_id', 'status']);
        });

        $now = now();
        DB::table('plans')->insert([
            ['key' => 'starter', 'name' => 'Starter', 'description' => 'One branch, core POS.', 'max_branches' => 1, 'features' => json_encode(['pos', 'kitchen', 'reports']), 'created_at' => $now, 'updated_at' => $now],
            ['key' => 'growth', 'name' => 'Growth', 'description' => 'Online storefront, loyalty and inventory.', 'max_branches' => 1, 'features' => json_encode(['pos', 'kitchen', 'reports', 'storefront', 'loyalty', 'inventory']), 'created_at' => $now, 'updated_at' => $now],
            ['key' => 'enterprise', 'name' => 'Enterprise', 'description' => 'Multi-branch, advanced reporting and integrations.', 'max_branches' => null, 'features' => json_encode(['pos', 'kitchen', 'reports', 'storefront', 'loyalty', 'inventory', 'multi_branch', 'integrations']), 'created_at' => $now, 'updated_at' => $now],
        ]);

        // Businesses that already exist keep working exactly as before: no branch limit, active (or still on their trial).
        DB::table('businesses')->update(['plan_key' => 'enterprise', 'status' => 'active']);
        DB::table('businesses')->whereIn('plan', ['trial'])->update(['status' => 'trial']);
    }

    public function down(): void
    {
        Schema::dropIfExists('billing_invoices');
        Schema::table('businesses', fn (Blueprint $t) => $t->dropColumn(['plan_key', 'status', 'period_ends_at', 'suspended_at', 'suspended_reason']));
        Schema::dropIfExists('plans');
    }
};
