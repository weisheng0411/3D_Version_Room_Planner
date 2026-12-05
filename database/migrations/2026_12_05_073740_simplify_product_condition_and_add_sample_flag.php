<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Condition is now just New or Second-hand. Sample products shipped with
     * the prototype are flagged so they are never mistaken for real listings.
     */
    public function up(): void
    {
        DB::table('products')
            ->whereIn('condition', ['like_new', 'good', 'fair'])
            ->update(['condition' => 'second_hand']);

        Schema::table('products', function (Blueprint $table) {
            $table->boolean('is_sample')->default(false)->after('status');
        });
    }

    public function down(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->dropColumn('is_sample');
        });

        DB::table('products')->where('condition', 'second_hand')->update(['condition' => 'good']);
    }
};
