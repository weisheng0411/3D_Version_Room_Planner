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
        $this->assertCount(9, $products);
        $this->assertTrue($products->every(fn (Product $product) => $product->is_sample && $product->isPublished()));
        Storage::disk('public')->assertExists($products->pluck('model_path')->all());
    }
}
