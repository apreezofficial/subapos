<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('ingredients', function (Blueprint $t) {
            $t->id();
            $t->foreignId('business_id')->constrained()->cascadeOnDelete();
            $t->string('name');
            $t->string('unit', 8)->default('pcs');                // g | kg | ml | l | pcs
            $t->decimal('stock_qty', 14, 3)->default(0);          // the ledger's running balance
            $t->decimal('low_at', 14, 3)->nullable();             // alert when stock is at or below this
            $t->unsignedInteger('cost_minor')->nullable();        // cost of one unit, in pesewas
            $t->boolean('is_active')->default(true);
            $t->timestamps();
            $t->unique(['business_id', 'name']);
        });

        Schema::create('recipe_lines', function (Blueprint $t) {
            $t->id();
            $t->foreignId('product_id')->constrained()->cascadeOnDelete();
            $t->foreignId('ingredient_id')->constrained()->cascadeOnDelete();
            $t->decimal('quantity', 14, 4);                       // ingredient used by ONE portion of the product
            $t->timestamps();
            $t->unique(['product_id', 'ingredient_id']);
        });

        // Append-only: rows are never changed or deleted. A mistake is corrected by a new, opposite row.
        Schema::create('stock_movements', function (Blueprint $t) {
            $t->id();
            $t->foreignId('business_id')->constrained()->cascadeOnDelete();
            $t->foreignId('ingredient_id')->constrained()->cascadeOnDelete();
            $t->string('type', 20);  // opening | receipt | sale | cancel_restore | waste | adjustment | count
            $t->decimal('quantity', 14, 3);                       // signed
            $t->decimal('balance_after', 14, 3);
            $t->unsignedInteger('unit_cost_minor')->nullable();
            $t->string('reason')->nullable();
            $t->unsignedBigInteger('order_id')->nullable()->index();
            $t->unsignedBigInteger('purchase_order_id')->nullable()->index();
            $t->unsignedBigInteger('user_id')->nullable();
            $t->timestamp('created_at')->useCurrent();
            $t->index(['ingredient_id', 'id']);
        });

        Schema::create('suppliers', function (Blueprint $t) {
            $t->id();
            $t->foreignId('business_id')->constrained()->cascadeOnDelete();
            $t->string('name');
            $t->string('phone')->nullable();
            $t->string('email')->nullable();
            $t->string('notes')->nullable();
            $t->boolean('is_active')->default(true);
            $t->timestamps();
            $t->unique(['business_id', 'name']);
        });

        Schema::create('purchase_orders', function (Blueprint $t) {
            $t->id();
            $t->foreignId('business_id')->constrained()->cascadeOnDelete();
            $t->foreignId('supplier_id')->constrained()->restrictOnDelete();
            $t->string('reference')->unique();
            $t->string('status', 12)->default('draft');          // draft | ordered | received | cancelled
            $t->string('invoice_number')->nullable();            // the supplier's invoice, noted when goods arrive
            $t->string('note')->nullable();
            $t->unsignedBigInteger('created_by')->nullable();
            $t->timestamp('ordered_at')->nullable();
            $t->timestamp('received_at')->nullable();
            $t->timestamps();
            $t->index(['business_id', 'status']);
        });

        Schema::create('purchase_order_lines', function (Blueprint $t) {
            $t->id();
            $t->foreignId('purchase_order_id')->constrained()->cascadeOnDelete();
            $t->foreignId('ingredient_id')->constrained()->restrictOnDelete();
            $t->decimal('quantity', 14, 3);
            $t->decimal('received_quantity', 14, 3)->default(0);
            $t->unsignedInteger('unit_cost_minor')->default(0);
            $t->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('purchase_order_lines');
        Schema::dropIfExists('purchase_orders');
        Schema::dropIfExists('suppliers');
        Schema::dropIfExists('stock_movements');
        Schema::dropIfExists('recipe_lines');
        Schema::dropIfExists('ingredients');
    }
};
