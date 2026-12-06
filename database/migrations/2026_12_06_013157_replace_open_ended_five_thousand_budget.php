<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * "RM5,000+" had no ceiling and is no longer offered now that budgets
     * go up to RM100,000; projects that chose it keep having no ceiling.
     */
    public function up(): void
    {
        DB::table('design_projects')->where('budget_range', '5000_plus')->update(['budget_range' => 'no_limit']);
    }

    public function down(): void
    {
        //
    }
};
