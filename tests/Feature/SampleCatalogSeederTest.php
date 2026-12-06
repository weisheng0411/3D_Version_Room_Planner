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

    private const int PIECES = 68;

    public function test_it_publishes_sample_pieces_flagged_as_samples_with_their_models(): void
    {
        Storage::fake('public');

        $this->seed(SampleCatalogSeeder::class);

        $products = Product::all();
        $this->assertCount(self::PIECES, $products);
        $this->assertCount(self::PIECES, $products->pluck('name')->unique());
        $this->assertTrue($products->every(fn (Product $product) => $product->is_sample && $product->isPublished()));
        Storage::disk('public')->assertExists($products->pluck('model_path')->all());
    }

    public function test_pieces_that_share_a_model_are_painted_in_their_own_colours(): void
    {
        Storage::fake('public');

        $this->seed(SampleCatalogSeeder::class);

        $navy = $this->colours(Product::where('name', 'Navy velvet sofa')->sole());
        $linen = $this->colours(Product::where('name', 'Linen three-seat sofa')->sole());

        $this->assertNotEquals($linen['Linen'], $navy['Linen']);
        $this->assertEqualsWithDelta([0.0284, 0.0482, 0.107, 1], $navy['Linen'], 0.0001);
    }

    public function test_every_sample_piece_shows_a_photo_of_its_own(): void
    {
        Storage::fake('public');

        $this->seed(SampleCatalogSeeder::class);

        $photos = Product::all()->map(fn (Product $product) => $product->photoUrl());
        $this->assertCount(self::PIECES, $photos->filter()->unique());
        $this->assertStringEndsWith('images/marketplace/sofa.jpg', Product::where('name', 'Linen three-seat sofa')->sole()->photoUrl());
        $this->assertStringEndsWith('images/marketplace/navy-velvet-sofa.jpg', Product::where('name', 'Navy velvet sofa')->sole()->photoUrl());
    }

    public function test_a_rerun_adds_missing_pieces_and_updates_the_others_in_place(): void
    {
        Storage::fake('public');

        $this->seed(SampleCatalogSeeder::class);
        $sofa = Product::where('name', 'Linen three-seat sofa')->sole();
        $sofa->update(['price' => 1]);
        Product::where('name', 'Oak bedside table')->delete();

        $this->seed(SampleCatalogSeeder::class);

        $this->assertSame(1, Product::where('name', 'Oak bedside table')->count());
        $this->assertSame(2500.0, (float) $sofa->refresh()->price);
        $this->assertSame($sofa->id, Product::where('name', 'Linen three-seat sofa')->sole()->id);
        $this->assertCount(self::PIECES, Product::all());
    }

    /**
     * Each material's colour in the product's 3D model.
     *
     * @return array<string, list<float>>
     */
    private function colours(Product $product): array
    {
        $glb = Storage::disk('public')->get($product->model_path);
        $gltf = json_decode(substr($glb, 20, unpack('V', $glb, 12)[1]), true);

        return collect($gltf['materials'])
            ->mapWithKeys(fn (array $material) => [$material['name'] => $material['pbrMetallicRoughness']['baseColorFactor']])
            ->all();
    }
}
