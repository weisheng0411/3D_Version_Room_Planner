<?php

namespace App\Http\Resources;

use App\Models\DesignProject;
use App\Models\ProjectItem;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Storage;

/**
 * A project summary for cards and the editor header. Expects items.product loaded.
 *
 * @mixin DesignProject
 */
class DesignProjectResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $disk = Storage::disk('public');

        return [
            'id' => $this->id,
            'name' => $this->name,
            'room_source' => $this->room_source->value,
            'room_source_label' => $this->room_source->label(),
            'room_model_url' => $this->room_model_path === null ? null : $disk->url($this->room_model_path),
            'room_length_m' => $this->room_length_m,
            'room_width_m' => $this->room_width_m,
            'room_height_m' => $this->room_height_m,
            'budget' => $this->budget,
            'thumbnail_url' => $this->thumbnail_path === null ? null : $disk->url($this->thumbnail_path),
            'status' => $this->status()->value,
            'status_label' => $this->status()->label(),
            'items_count' => $this->items->count(),
            'total_price' => $this->totalPrice(),
            'footprints' => $this->items->map(fn (ProjectItem $item) => [
                'id' => $item->id,
                'x' => $item->position_x,
                'z' => $item->position_z,
                'rotation' => $item->rotation_y,
                'length' => $item->product->length_m * $item->scale_x,
                'width' => $item->product->width_m * $item->scale_z,
            ])->all(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
