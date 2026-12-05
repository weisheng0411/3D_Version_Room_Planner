<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * The budget a customer picks from a list of ranges (a DesignBudget),
     * shown in the editor and used by the AI design assistant.
     */
    public function up(): void
    {
        Schema::table('design_projects', function (Blueprint $table) {
            $table->string('budget_range', 20)->nullable()->after('budget');
        });
    }

    public function down(): void
    {
        Schema::table('design_projects', function (Blueprint $table) {
            $table->dropColumn('budget_range');
        });
    }
};
