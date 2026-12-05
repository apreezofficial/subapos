<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('checkout_intents', function (Blueprint $t) {
            $t->string('customer_email')->nullable()->after('customer_phone');
        });
        Schema::table('payment_attempts', function (Blueprint $t) {
            $t->text('checkout_url')->nullable()->after('status'); // hosted checkout the customer is sent to
        });
        Schema::table('refunds', function (Blueprint $t) {
            $t->string('provider_reference')->nullable()->after('reason'); // our unique refund reference sent to the provider
            $t->string('provider_status')->nullable()->after('provider_reference'); // pending | processed | ...
        });
    }

    public function down(): void
    {
        Schema::table('refunds', fn (Blueprint $t) => $t->dropColumn(['provider_reference', 'provider_status']));
        Schema::table('payment_attempts', fn (Blueprint $t) => $t->dropColumn('checkout_url'));
        Schema::table('checkout_intents', fn (Blueprint $t) => $t->dropColumn('customer_email'));
    }
};
