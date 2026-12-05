<?php

namespace Database\Factories;

use App\Enums\RoomSource;
use App\Models\DesignProject;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<DesignProject>
 */
class DesignProjectFactory extends Factory
{
    /**
     * Define the model's default state: a 4.5 × 3.6 m room, 2.7 m high.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'customer_id' => User::factory(),
            'name' => ucfirst(fake()->words(2, true)),
            'room_source' => RoomSource::Dimensions,
            'room_length_m' => 4.5,
            'room_width_m' => 3.6,
            'room_height_m' => 2.7,
            'budget' => 5000,
        ];
    }

    /**
     * The customer's own room model instead of typed dimensions.
     */
    public function uploadedRoom(): static
    {
        return $this->state(fn (array $attributes) => [
            'room_source' => RoomSource::Upload,
            'room_length_m' => null,
            'room_width_m' => null,
            'room_height_m' => null,
        ])->afterCreating(function (DesignProject $project) {
            $project->forceFill(['room_model_path' => $project->filesDirectory().'/room.glb'])->save();
        });
    }

    public function withBudget(float $budget): static
    {
        return $this->state(fn (array $attributes) => [
            'budget' => $budget,
        ]);
    }
}
