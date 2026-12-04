<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('customers', function (Blueprint $t) {
            $t->id();
            $t->foreignId('business_id')->constrained()->cascadeOnDelete();
            $t->string('name');
            $t->string('phone');
            $t->unsignedInteger('points')->default(0);
            $t->timestamps();
            $t->unique(['business_id', 'phone']);
        });

        Schema::create('discount_codes', function (Blueprint $t) {
            $t->id();
            $t->foreignId('business_id')->constrained()->cascadeOnDelete();
            $t->string('code');
            $t->unsignedTinyInteger('percent')->nullable();
            $t->decimal('amount', 10, 2)->nullable();
            $t->boolean('active')->default(true);
            $t->unsignedInteger('max_uses')->nullable();
            $t->unsignedInteger('used_count')->default(0);
            $t->timestamp('expires_at')->nullable();
            $t->timestamps();
            $t->unique(['business_id', 'code']);
        });

        Schema::create('spin_prizes', function (Blueprint $t) {
            $t->id();
            $t->foreignId('business_id')->constrained()->cascadeOnDelete();
            $t->string('label');
            $t->string('kind'); // none | percent | amount | free_item
            $t->decimal('value', 10, 2)->nullable();
            $t->unsignedInteger('weight')->default(1);
            $t->timestamps();
        });

        Schema::create('orders', function (Blueprint $t) {
            $t->id();
            $t->foreignId('business_id')->constrained()->cascadeOnDelete();
            $t->foreignId('customer_id')->nullable()->constrained()->nullOnDelete();
            $t->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $t->string('code')->unique();                       // ORD-098071
            $t->string('channel')->default('online');           // in_store | online | qr | whatsapp
            $t->string('table_label')->nullable();
            $t->string('customer_name');
            $t->string('customer_phone')->nullable();
            $t->string('fulfilment')->default('pickup');        // pickup | delivery | dine_in
            $t->string('payment_method')->default('pay_at_pickup'); // pay_at_pickup | momo | card | cash
            $t->string('payment_status')->default('pending');   // pending | paid | refunded
            $t->string('status')->default('placed');            // placed | preparing | ready | picked_up | cancelled
            $t->text('note')->nullable();
            $t->decimal('subtotal', 10, 2);
            $t->unsignedInteger('points_used')->default(0);
            $t->decimal('discount_total', 10, 2)->default(0);
            $t->decimal('total', 10, 2);
            $t->timestamps();
            $t->index(['business_id', 'status']);
        });

        Schema::create('order_items', function (Blueprint $t) {
            $t->id();
            $t->foreignId('order_id')->constrained()->cascadeOnDelete();
            $t->foreignId('product_id')->nullable()->constrained()->nullOnDelete();
            $t->string('name');
            $t->decimal('unit_price', 10, 2);
            $t->unsignedInteger('quantity');
            $t->decimal('line_total', 10, 2);
            $t->timestamps();
        });

        Schema::create('audit_logs', function (Blueprint $t) {
            $t->id();
            $t->foreignId('business_id')->constrained()->cascadeOnDelete();
            $t->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $t->string('action');
            $t->string('subject_type')->nullable();
            $t->unsignedBigInteger('subject_id')->nullable();
            $t->json('meta')->nullable();
            $t->timestamps();
            $t->index(['business_id', 'created_at']);
        });
    }

    public function down(): void
    {
        foreach (['audit_logs', 'order_items', 'orders', 'spin_prizes', 'discount_codes', 'customers'] as $t) {
            Schema::dropIfExists($t);
        }
    }
};
