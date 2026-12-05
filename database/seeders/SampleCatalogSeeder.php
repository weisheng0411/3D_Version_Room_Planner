<?php

namespace Database\Seeders;

use App\Enums\ProductCategory;
use App\Enums\ProductCondition;
use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Http\File;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * Published sample pieces so the marketplace and room editor can be tried
 * before real providers upload. Every one is flagged as a sample and is
 * labelled as such wherever it appears. Safe to run more than once.
 */
class SampleCatalogSeeder extends Seeder
{
    public const string PROVIDER_EMAIL = 'samples@roomfit.test';

    /**
     * @var list<array{file: string, name: string, category: ProductCategory, condition: ProductCondition, price: int, size: array{float, float, float}, description: string, defects?: string}>
     */
    private const array PIECES = [
        ['file' => 'sofa', 'name' => 'Linen three-seat sofa', 'category' => ProductCategory::Sofa, 'condition' => ProductCondition::New, 'price' => 2500, 'size' => [2.0, 0.9, 0.82], 'description' => 'Deep seat, loose linen cushions, walnut legs.'],
        ['file' => 'coffee-table', 'name' => 'Oak coffee table', 'category' => ProductCategory::Table, 'condition' => ProductCondition::New, 'price' => 800, 'size' => [1.1, 0.6, 0.42], 'description' => 'Solid oak with a lower shelf for books.'],
        ['file' => 'armchair', 'name' => 'Rattan armchair', 'category' => ProductCategory::Chair, 'condition' => ProductCondition::SecondHand, 'price' => 280, 'size' => [0.75, 0.78, 0.8], 'description' => 'A 1970s rattan chair with new cushions.', 'defects' => 'Light wear on the left arm.'],
        ['file' => 'dining-chair', 'name' => 'Walnut dining chair', 'category' => ProductCategory::Chair, 'condition' => ProductCondition::New, 'price' => 320, 'size' => [0.46, 0.52, 0.86], 'description' => 'Slatted back, upholstered seat.'],
        ['file' => 'bed', 'name' => 'Queen platform bed', 'category' => ProductCategory::Bed, 'condition' => ProductCondition::New, 'price' => 1900, 'size' => [2.1, 1.65, 1.0], 'description' => 'Low oak frame with a tall headboard. Mattress and bedding shown.'],
        ['file' => 'wardrobe', 'name' => 'Two-door wardrobe', 'category' => ProductCategory::Storage, 'condition' => ProductCondition::SecondHand, 'price' => 1200, 'size' => [1.2, 0.64, 2.0], 'description' => 'Walnut carcass, oak doors, brass handles.', 'defects' => 'Small scratch on the right door.'],
        ['file' => 'floor-lamp', 'name' => 'Linen floor lamp', 'category' => ProductCategory::Lighting, 'condition' => ProductCondition::New, 'price' => 260, 'size' => [0.4, 0.4, 1.6], 'description' => 'Brass stem, linen shade, warm light.'],
        ['file' => 'rug', 'name' => 'Terracotta wool rug', 'category' => ProductCategory::Rug, 'condition' => ProductCondition::New, 'price' => 680, 'size' => [2.0, 1.4, 0.02], 'description' => 'Hand-tufted wool, 200 × 140 cm.'],
        ['file' => 'desk', 'name' => 'Oak writing desk', 'category' => ProductCategory::Desk, 'condition' => ProductCondition::SecondHand, 'price' => 950, 'size' => [1.3, 0.65, 0.75], 'description' => 'Iron legs, one drawer.', 'defects' => 'Ink stain inside the drawer.'],
    ];

    public function run(): void
    {
        if (User::where('email', self::PROVIDER_EMAIL)->exists()) {
            return;
        }

        $provider = User::create([
            'name' => 'RoomFit Samples',
            'email' => self::PROVIDER_EMAIL,
            'role' => UserRole::Provider,
            'password' => Str::password(32),
        ]);
        $provider->forceFill(['email_verified_at' => now()])->save();

        foreach (self::PIECES as $piece) {
            [$length, $width, $height] = $piece['size'];

            $product = $provider->products()->create([
                'name' => $piece['name'],
                'brand' => 'RoomFit Samples',
                'description' => $piece['description'],
                'category' => $piece['category'],
                'price' => $piece['price'],
                'condition' => $piece['condition'],
                'length_m' => $length,
                'width_m' => $width,
                'height_m' => $height,
                'defect_notes' => $piece['defects'] ?? null,
                'status' => ProductStatus::Published,
                'is_sample' => true,
            ]);

            $product->forceFill([
                'model_path' => Storage::disk('public')->putFileAs(
                    $product->filesDirectory(),
                    new File(database_path("seeders/sample-models/{$piece['file']}.glb")),
                    $piece['file'].'.glb',
                ),
            ])->save();
        }
    }
}
