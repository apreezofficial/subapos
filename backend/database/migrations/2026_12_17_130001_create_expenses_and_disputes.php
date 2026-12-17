<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('expense_categories', function (Blueprint $t) {
            $t->id();
            $t->foreignId('business_id')->constrained()->cascadeOnDelete();
            $t->string('name', 60);
            $t->timestamps();
            $t->unique(['business_id', 'name']);
        });

        Schema::create('expenses', function (Blueprint $t) {
            $t->id();
            $t->foreignId('business_id')->constrained()->cascadeOnDelete();
            $t->foreignId('category_id')->constrained('expense_categories')->restrictOnDelete();
            $t->foreignId('supplier_id')->nullable()->constrained()->nullOnDelete();
            $t->string('description');
            $t->unsignedBigInteger('amount_minor');
            $t->date('incurred_on');
            $t->string('attachment_url', 2000)->nullable();       // a link to the bill or receipt
            $t->string('status', 10)->default('pending');          // pending | approved | rejected
            $t->timestamp('paid_at')->nullable();
            $t->string('paid_method', 10)->nullable();             // cash | momo | bank | card
            $t->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $t->foreignId('decided_by')->nullable()->constrained('users')->nullOnDelete();
            $t->timestamp('decided_at')->nullable();
            $t->string('decision_note')->nullable();
            $t->timestamps();
            $t->index(['business_id', 'incurred_on']);
        });

        Schema::create('payment_disputes', function (Blueprint $t) {
            $t->id();
            $t->foreignId('business_id')->constrained()->cascadeOnDelete();
            $t->foreignId('payment_attempt_id')->nullable()->constrained('payment_attempts')->nullOnDelete();
            $t->foreignId('order_id')->nullable()->constrained('orders')->nullOnDelete();
            $t->string('provider_ref')->nullable();                // the provider's dispute id
            $t->string('source', 10)->default('manual');           // paystack | manual
            $t->unsignedBigInteger('amount_minor');
            $t->string('reason')->nullable();
            $t->string('status', 20)->default('open');             // open | evidence_submitted | won | lost
            $t->text('evidence')->nullable();
            $t->timestamp('due_at')->nullable();
            $t->timestamp('resolved_at')->nullable();
            $t->string('resolution_note')->nullable();
            $t->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $t->timestamps();
            $t->unique(['business_id', 'provider_ref']);
            $t->index(['business_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('payment_disputes');
        Schema::dropIfExists('expenses');
        Schema::dropIfExists('expense_categories');
    }
};
