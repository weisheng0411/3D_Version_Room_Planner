<?php

namespace Database\Factories;

use App\Enums\ProductCategory;
use App\Enums\ProductCondition;
use App\Enums\ProductStatus;
use App\Models\Product;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Product>
 */
class ProductFactory extends Factory
{
    /**
     * Define the model's default state: a new piece, still a draft.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'provider_id' => User::factory()->provider(),
            'name' => ucfirst(fake()->words(3, true)),
            'brand' => fake()->company(),
            'description' => fake()->sentence(),
            'category' => fake()->randomElement(ProductCategory::cases()),
            'price' => fake()->randomFloat(2, 50, 3000),
            'condition' => ProductCondition::New,
            'length_m' => fake()->randomFloat(2, 0.4, 2.2),
            'width_m' => fake()->randomFloat(2, 0.4, 1.0),
            'height_m' => fake()->randomFloat(2, 0.4, 1.2),
            'defect_notes' => null,
            'model_path' => 'products/models/'.fake()->uuid().'.glb',
            'status' => ProductStatus::Draft,
        ];
    }

    /**
     * Visible to customers in the room editor.
     */
    public function published(): static
    {
        return $this->state(fn (array $attributes) => [
            'status' => ProductStatus::Published,
        ]);
    }

    /**
     * A used piece, with a note about its wear.
     */
    public function secondHand(): static
    {
        return $this->state(fn (array $attributes) => [
            'condition' => ProductCondition::SecondHand,
            'defect_notes' => 'Light scratches on the top.',
        ]);
    }

    /**
     * Shipped with the prototype rather than uploaded by a real provider.
     */
    public function sample(): static
    {
        return $this->state(fn (array $attributes) => [
            'is_sample' => true,
        ]);
    }

    /**
     * No 3D model uploaded yet.
     */
    public function withoutModel(): static
    {
        return $this->state(fn (array $attributes) => [
            'model_path' => null,
        ]);
    }

    /**
     * A fixed footprint and height, in metres.
     */
    public function sized(float $length, float $width, float $height): static
    {
        return $this->state(fn (array $attributes) => [
            'length_m' => $length,
            'width_m' => $width,
            'height_m' => $height,
        ]);
    }
}
