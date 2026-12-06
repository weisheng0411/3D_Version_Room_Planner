<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * The room's shape as a grid of half-metre floor squares, for rooms that
     * are not a plain rectangle (an L-shape, for example). Null means the
     * whole length × width is floor.
     */
    public function up(): void
    {
        Schema::table('design_projects', function (Blueprint $table) {
            $table->json('floor_plan')->nullable()->after('room_style');
        });
    }

    public function down(): void
    {
        Schema::table('design_projects', function (Blueprint $table) {
            $table->dropColumn('floor_plan');
        });
    }
};
