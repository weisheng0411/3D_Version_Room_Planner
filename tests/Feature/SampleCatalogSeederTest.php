<?php

namespace Tests\Feature;

use App\Models\Product;
use Database\Seeders\SampleCatalogSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class SampleCatalogSeederTest extends TestCase
{
    use RefreshDatabase;

    public function test_it_publishes_sample_pieces_flagged_as_samples_with_their_models(): void
    {
        Storage::fake('public');

        $this->seed(SampleCatalogSeeder::class);
        $this->seed(SampleCatalogSeeder::class);

        $products = Product::all();
        $this->assertCount(15, $products);
        $this->assertTrue($products->every(fn (Product $product) => $product->is_sample && $product->isPublished()));
        Storage::disk('public')->assertExists($products->pluck('model_path')->all());
    }

    public function test_a_rerun_adds_pieces_missing_from_an_existing_catalog(): void
    {
        Storage::fake('public');

        $this->seed(SampleCatalogSeeder::class);
        Product::where('name', 'Oak bedside table')->delete();

        $this->seed(SampleCatalogSeeder::class);

        $this->assertSame(1, Product::where('name', 'Oak bedside table')->count());
        $this->assertCount(15, Product::all());
    }
}
