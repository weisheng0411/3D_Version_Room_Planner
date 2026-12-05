<?php

namespace Database\Factories;

use App\Models\DesignProject;
use App\Models\Product;
use App\Models\ProjectItem;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<ProjectItem>
 */
class ProjectItemFactory extends Factory
{
    /**
     * Define the model's default state: a published piece in the middle of the room.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'project_id' => DesignProject::factory(),
            'product_id' => Product::factory()->published(),
            'position_x' => 0,
            'position_y' => 0,
            'position_z' => 0,
            'rotation_y' => 0,
            'scale_x' => 1,
            'scale_y' => 1,
            'scale_z' => 1,
        ];
    }

    public function at(float $x, float $z, float $rotation = 0): static
    {
        return $this->state(fn (array $attributes) => [
            'position_x' => $x,
            'position_z' => $z,
            'rotation_y' => $rotation,
        ]);
    }
}
