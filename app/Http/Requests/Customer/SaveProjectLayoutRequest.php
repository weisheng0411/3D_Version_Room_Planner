<?php

namespace App\Http\Requests\Customer;

use App\Enums\ProductStatus;
use App\Models\DesignProject;
use App\Models\Product;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class SaveProjectLayoutRequest extends FormRequest
{
    /** Largest editor snapshot accepted, in bytes once decoded. */
    private const int MAX_THUMBNAIL_BYTES = 3 * 1024 * 1024;

    public function authorize(): bool
    {
        return $this->user()->can('update', $this->project());
    }

    /**
     * The whole room as the editor holds it: every placed piece, how many
     * pieces overlap or stick out, and a snapshot for the project cards.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'items' => ['present', 'array', 'max:300'],
            'items.*.product_id' => ['required', 'integer'],
            'items.*.position_x' => ['required', 'numeric', 'between:-500,500'],
            'items.*.position_y' => ['required', 'numeric', 'between:-500,500'],
            'items.*.position_z' => ['required', 'numeric', 'between:-500,500'],
            'items.*.rotation_y' => ['required', 'numeric', 'between:-360,360'],
            'items.*.scale_x' => ['required', 'numeric', 'between:0.1,10'],
            'items.*.scale_y' => ['required', 'numeric', 'between:0.1,10'],
            'items.*.scale_z' => ['required', 'numeric', 'between:0.1,10'],
            'conflict_count' => ['required', 'integer', 'min:0'],
            'thumbnail' => ['nullable', 'string', 'starts_with:data:image/jpeg;base64,,data:image/png;base64,'],
        ];
    }

    /**
     * Pieces must be published, or already in this room from before they
     * were unpublished. The snapshot must decode and stay small.
     *
     * @return array<int, callable(Validator): void>
     */
    public function after(): array
    {
        return [
            function (Validator $validator) {
                if ($validator->errors()->isNotEmpty()) {
                    return;
                }

                $requested = collect($this->input('items'))->pluck('product_id')->unique();
                $allowed = Product::query()
                    ->whereIn('id', $requested)
                    ->where(fn ($query) => $query
                        ->where('status', ProductStatus::Published)
                        ->orWhereIn('id', $this->project()->items()->select('product_id')))
                    ->pluck('id');

                if ($requested->diff($allowed)->isNotEmpty()) {
                    $validator->errors()->add('items', 'Some pieces are no longer available. Reload the page.');
                }

                if ($this->filled('thumbnail') && $this->thumbnailBytes() === null) {
                    $validator->errors()->add('thumbnail', 'The room snapshot is not a valid image.');
                }
            },
        ];
    }

    /**
     * The decoded snapshot, or null when it is not a small valid image.
     */
    public function thumbnailBytes(): ?string
    {
        $data = base64_decode(substr((string) $this->input('thumbnail'), strpos((string) $this->input('thumbnail'), ',') + 1), true);

        if ($data === false || strlen($data) > self::MAX_THUMBNAIL_BYTES || @getimagesizefromstring($data) === false) {
            return null;
        }

        return $data;
    }

    private function project(): DesignProject
    {
        /** @var DesignProject */
        return $this->route('project');
    }
}
