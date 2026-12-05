<?php

namespace App\Http\Resources;

use App\Models\Product;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Storage;

/**
 * @mixin Product
 */
class ProductResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'brand' => $this->brand,
            'description' => $this->description,
            'category' => $this->category->value,
            'category_label' => $this->category->label(),
            'price' => $this->price,
            'condition' => $this->condition->value,
            'condition_label' => $this->condition->label(),
            'is_second_hand' => $this->condition->isSecondHand(),
            'length_m' => $this->length_m,
            'width_m' => $this->width_m,
            'height_m' => $this->height_m,
            'defect_notes' => $this->defect_notes,
            'status' => $this->status->value,
            'is_sample' => $this->is_sample,
            'model_url' => $this->model_path === null ? null : Storage::disk('public')->url($this->model_path),
            'thumbnail_url' => $this->thumbnail_path === null ? null : Storage::disk('public')->url($this->thumbnail_path),
            'model_format' => $this->model_path === null ? null : pathinfo($this->model_path, PATHINFO_EXTENSION),
            'provider_name' => $this->whenLoaded('provider', fn () => $this->provider->name),
            'placements_count' => $this->whenCounted('projectItems'),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
