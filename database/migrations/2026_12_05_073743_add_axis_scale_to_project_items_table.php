<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Pieces can be resized along each axis, and lifted off the floor of an
     * uploaded room, so each item stores a height and three scale factors.
     */
    public function up(): void
    {
        Schema::table('project_items', function (Blueprint $table) {
            $table->decimal('position_y', 8, 3)->default(0)->after('position_x');
            $table->decimal('scale_x', 5, 3)->default(1)->after('rotation_y');
            $table->decimal('scale_y', 5, 3)->default(1)->after('scale_x');
            $table->decimal('scale_z', 5, 3)->default(1)->after('scale_y');
        });

        DB::table('project_items')->update([
            'scale_x' => DB::raw('scale'),
            'scale_y' => DB::raw('scale'),
            'scale_z' => DB::raw('scale'),
        ]);

        Schema::table('project_items', function (Blueprint $table) {
            $table->dropColumn('scale');
        });
    }

    public function down(): void
    {
        Schema::table('project_items', function (Blueprint $table) {
            $table->decimal('scale', 5, 3)->default(1);
        });

        DB::table('project_items')->update(['scale' => DB::raw('scale_x')]);

        Schema::table('project_items', function (Blueprint $table) {
            $table->dropColumn(['position_y', 'scale_x', 'scale_y', 'scale_z']);
        });
    }
};
