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
        Schema::create('products', function (Blueprint $table) {
            $table->id();
            $table->foreignId('provider_id')->constrained('users')->cascadeOnDelete();
            $table->string('name');
            $table->string('brand')->nullable();
            $table->text('description')->nullable();
            $table->string('category');
            $table->decimal('price', 10, 2);
            $table->string('condition');
            $table->decimal('length_m', 6, 3);
            $table->decimal('width_m', 6, 3);
            $table->decimal('height_m', 6, 3);
            $table->text('defect_notes')->nullable();
            $table->string('model_path')->nullable();
            $table->string('status')->default('draft');
            $table->timestamps();

            $table->index(['status', 'category', 'price']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('products');
    }
};
