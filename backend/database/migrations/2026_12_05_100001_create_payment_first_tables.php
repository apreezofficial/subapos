<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        // An order exists only after verified payment. Until then there is only a checkout intent.
        Schema::create('checkout_intents', function (Blueprint $t) {
            $t->id();
            $t->foreignId('business_id')->constrained()->cascadeOnDelete();
            $t->string('public_id')->unique();             // unguessable, used by the customer to resume/track
            $t->string('reference')->unique();             // sent to the payment provider
            $t->string('idempotency_key')->nullable();
            $t->string('channel')->default('online');      // online | qr | pos
            $t->string('table_label')->nullable();
            $t->string('customer_name');
            $t->string('customer_phone')->nullable();
            $t->string('fulfilment')->default('pickup');
            $t->text('note')->nullable();
            $t->string('tag')->nullable();
            $t->json('lines');                             // immutable snapshot: product_id, name, unit_minor, qty
            $t->unsignedBigInteger('subtotal_minor');
            $t->unsignedInteger('points_used')->default(0);
            $t->unsignedBigInteger('discount_minor')->default(0);
            $t->unsignedBigInteger('total_minor');
            $t->char('currency', 3)->default('GHS');
            $t->foreignId('discount_code_id')->nullable()->constrained()->nullOnDelete();
            $t->string('status')->default('awaiting_payment'); // awaiting_payment | pending | paid | failed | expired | quarantined
            $t->timestamp('expires_at');
            $t->foreignId('order_id')->nullable()->constrained()->nullOnDelete();
            $t->timestamps();
            $t->unique(['business_id', 'idempotency_key']);
        });

        Schema::create('payment_attempts', function (Blueprint $t) {
            $t->id();
            $t->foreignId('checkout_intent_id')->constrained()->cascadeOnDelete();
            $t->string('method');                          // momo | card | cash
            $t->string('provider');                        // mock | cashier
            $t->string('provider_txn_id')->unique();       // one provider transaction can only ever be recorded once
            $t->unsignedBigInteger('amount_minor');
            $t->char('currency', 3)->default('GHS');
            $t->string('status')->default('pending');      // pending | verified | failed | refund_pending | partially_refunded | refunded
            $t->timestamp('verified_at')->nullable();
            $t->timestamps();
        });

        // The mock provider's own ledger. Verification always re-reads this, never the webhook body.
        Schema::create('gateway_transactions', function (Blueprint $t) {
            $t->id();
            $t->string('txn_id')->unique();
            $t->string('reference');
            $t->string('merchant_id');
            $t->unsignedBigInteger('amount_minor');
            $t->char('currency', 3);
            $t->string('status')->default('pending');      // pending | success | failed
            $t->timestamps();
        });

        Schema::create('webhook_events', function (Blueprint $t) {
            $t->id();
            $t->string('event_id')->unique();              // dedupe key: a replayed event is a no-op
            $t->timestamps();
        });

        Schema::create('payment_exceptions', function (Blueprint $t) {
            $t->id();
            $t->foreignId('checkout_intent_id')->constrained()->cascadeOnDelete();
            $t->string('txn_id');
            $t->string('type');                            // amount_mismatch | late_payment_unavailable | excess_payment
            $t->text('detail');
            $t->boolean('resolved')->default(false);
            $t->timestamps();
        });

        Schema::create('refunds', function (Blueprint $t) {
            $t->id();
            $t->foreignId('order_id')->constrained()->cascadeOnDelete();
            $t->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $t->string('credit_note')->unique();
            $t->unsignedBigInteger('amount_minor');
            $t->string('reason');
            $t->timestamps();
        });

        Schema::create('shifts', function (Blueprint $t) {
            $t->id();
            $t->foreignId('business_id')->constrained()->cascadeOnDelete();
            $t->foreignId('opened_by')->nullable()->constrained('users')->nullOnDelete();
            $t->unsignedBigInteger('float_minor')->default(0);
            $t->unsignedBigInteger('cash_sales_minor')->default(0);
            $t->timestamp('opened_at');
            $t->timestamp('closed_at')->nullable();
            $t->unsignedBigInteger('counted_minor')->nullable();
            $t->bigInteger('variance_minor')->nullable();
            $t->timestamps();
        });

        Schema::create('cash_movements', function (Blueprint $t) {
            $t->id();
            $t->foreignId('shift_id')->constrained()->cascadeOnDelete();
            $t->string('type');                            // in | out
            $t->unsignedBigInteger('amount_minor');
            $t->string('reason');
            $t->timestamps();
        });

        // Written in the same transaction as the paid order so the kitchen/notification worker can publish it reliably.
        Schema::create('outbox_events', function (Blueprint $t) {
            $t->id();
            $t->foreignId('business_id')->constrained()->cascadeOnDelete();
            $t->string('type');
            $t->json('payload');
            $t->timestamp('published_at')->nullable();
            $t->timestamps();
        });

        Schema::table('orders', function (Blueprint $t) {
            $t->foreignId('checkout_intent_id')->nullable()->unique()->after('business_id')->constrained()->nullOnDelete(); // one released order per intent
            $t->unsignedBigInteger('total_minor')->default(0)->after('total');
            $t->unsignedBigInteger('refunded_minor')->default(0)->after('total_minor');
            $t->string('collection_code', 8)->nullable()->after('code');
            $t->timestamp('paid_at')->nullable()->after('status');
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $t) {
            $t->dropConstrainedForeignId('checkout_intent_id');
            $t->dropColumn(['total_minor', 'refunded_minor', 'collection_code', 'paid_at']);
        });
        foreach (['outbox_events', 'cash_movements', 'shifts', 'refunds', 'payment_exceptions', 'webhook_events', 'gateway_transactions', 'payment_attempts', 'checkout_intents'] as $t) {
            Schema::dropIfExists($t);
        }
    }
};
