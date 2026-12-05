<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * A room is either built from typed dimensions or uploaded as a 3D model.
     * Uploaded rooms have no typed dimensions, and the budget became optional.
     */
    public function up(): void
    {
        Schema::table('design_projects', function (Blueprint $table) {
            $table->string('room_source')->default('dimensions')->after('name');
            $table->string('room_model_path')->nullable()->after('room_source');
            $table->decimal('room_length_m', 6, 3)->nullable()->change();
            $table->decimal('room_width_m', 6, 3)->nullable()->change();
            $table->decimal('room_height_m', 6, 3)->nullable()->change();
            $table->decimal('budget', 10, 2)->nullable()->change();
            $table->string('thumbnail_path')->nullable()->after('budget');
            $table->unsignedInteger('conflict_count')->default(0)->after('thumbnail_path');
        });
    }

    public function down(): void
    {
        Schema::table('design_projects', function (Blueprint $table) {
            $table->dropColumn(['room_source', 'room_model_path', 'thumbnail_path', 'conflict_count']);
        });
    }
};
