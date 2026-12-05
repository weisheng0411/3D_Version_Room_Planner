<?php

namespace App\Concerns;

use App\Enums\ProductCategory;
use App\Enums\ProductCondition;
use App\Rules\GltfModel;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Validation\Rule;

trait ProductValidationRules
{
    /**
     * Rules for a product's details and its 3D model. There is deliberately
     * no size cap on the model: providers upload their original files.
     *
     * @return array<string, array<int, ValidationRule|string>>
     */
    protected function productRules(bool $requiresModel): array
    {
        return [
            'name' => ['required', 'string', 'max:120'],
            'brand' => ['required', 'string', 'max:120'],
            'description' => ['required', 'string', 'max:2000'],
            'category' => ['required', Rule::enum(ProductCategory::class)],
            'price' => ['required', 'numeric', 'decimal:0,2', 'min:0', 'max:9999999'],
            'condition' => ['required', Rule::enum(ProductCondition::class)],
            'length_m' => ['required', 'numeric', 'min:0.05', 'max:20'],
            'width_m' => ['required', 'numeric', 'min:0.05', 'max:20'],
            'height_m' => ['required', 'numeric', 'min:0.05', 'max:10'],
            'defect_notes' => ['nullable', 'string', 'max:2000'],
            'photo' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:8192'],
            'model' => [$requiresModel ? 'required' : 'nullable', 'file', 'extensions:glb,gltf', new GltfModel],
            'thumbnail' => ['nullable', 'image', 'mimes:webp,png,jpeg', 'max:4096'],
            'publish' => ['sometimes', 'boolean'],
        ];
    }

    /**
     * @return array<string, string>
     */
    protected function productMessages(): array
    {
        return [
            'model.required' => 'Upload the 3D model (.glb or .gltf).',
            'model.extensions' => 'The 3D model must be a .glb or .gltf file.',
            'model.uploaded' => 'The 3D model could not be uploaded. The server may limit upload size; ask the site owner to raise it.',
        ];
    }
}
