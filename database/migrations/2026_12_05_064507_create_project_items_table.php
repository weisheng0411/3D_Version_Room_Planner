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
        Schema::create('project_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_id')->constrained('design_projects')->cascadeOnDelete();
            // Providers unpublish rather than delete a product that sits in someone's room.
            $table->foreignId('product_id')->constrained()->restrictOnDelete();
            // Floor position of the piece's centre, in metres from the room's centre.
            $table->decimal('position_x', 8, 3)->default(0);
            $table->decimal('position_z', 8, 3)->default(0);
            // Turn around the vertical axis, in degrees.
            $table->decimal('rotation_y', 7, 2)->default(0);
            $table->decimal('scale', 5, 3)->default(1);
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('project_items');
    }
};
