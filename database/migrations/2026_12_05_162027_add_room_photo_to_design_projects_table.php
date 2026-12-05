<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Rooms built from a photo keep the photo and how the room looks:
     * wall colour, floor finish, and where the windows and doors are.
     */
    public function up(): void
    {
        Schema::table('design_projects', function (Blueprint $table) {
            $table->string('room_photo_path')->nullable()->after('room_model_path');
            $table->json('room_style')->nullable()->after('room_photo_path');
        });
    }

    public function down(): void
    {
        Schema::table('design_projects', function (Blueprint $table) {
            $table->dropColumn(['room_photo_path', 'room_style']);
        });
    }
};
