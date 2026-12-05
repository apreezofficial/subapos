<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $t) {
            $t->string('tag', 6)->nullable()->after('code');            // call-out number shown on the kitchen ticket and public screen
            $t->timestamp('handed_over_at')->nullable()->after('paid_at');
            $t->foreignId('handed_over_by')->nullable()->after('handed_over_at')->constrained('users')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $t) {
            $t->dropConstrainedForeignId('handed_over_by');
            $t->dropColumn(['tag', 'handed_over_at']);
        });
    }
};
