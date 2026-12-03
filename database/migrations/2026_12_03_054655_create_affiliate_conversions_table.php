<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('affiliate_conversions', function (Blueprint $table) {
            $table->id();
            $table->string('network', 32);
            $table->string('transaction_id', 191);
            $table->string('offer', 191)->nullable();
            $table->string('gclid', 255)->nullable();
            $table->string('gbraid', 255)->nullable();
            $table->string('wbraid', 255)->nullable();
            $table->decimal('amount', 12, 2)->default(0);
            $table->char('currency', 3)->default('USD');
            $table->decimal('amount_cad', 12, 2)->default(0);
            $table->decimal('fx_rate', 16, 8)->default(0);
            $table->string('status', 32);
            $table->string('transaction_type', 32)->default('purchase');
            $table->unsignedInteger('attempt_count')->default(0);
            $table->text('last_error')->nullable();
            $table->timestamp('conversion_time');
            $table->string('conversion_timezone', 64)->default('America/Toronto');
            $table->json('raw_payload');
            $table->timestamp('uploaded_at')->nullable();
            $table->timestamps();

            $table->unique(['network', 'transaction_id']);
            $table->index(['status', 'id']);
            $table->index('conversion_time');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('affiliate_conversions');
    }
};
