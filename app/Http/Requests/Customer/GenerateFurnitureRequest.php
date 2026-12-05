<?php

namespace App\Http\Requests\Customer;

use App\Enums\ProductCategory;
use App\Models\DesignProject;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class GenerateFurnitureRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('create', DesignProject::class);
    }

    /**
     * A photo of the customer's own piece, its real size, and the room it goes in.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'image' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:10240'],
            'name' => ['required', 'string', 'max:120'],
            'category' => ['required', Rule::enum(ProductCategory::class)],
            'description' => ['nullable', 'string', 'max:2000'],
            'length_m' => ['required', 'numeric', 'min:0.05', 'max:20'],
            'width_m' => ['required', 'numeric', 'min:0.05', 'max:20'],
            'height_m' => ['required', 'numeric', 'min:0.05', 'max:10'],
            'project_id' => ['required', 'integer', Rule::exists(DesignProject::class, 'id')->where('customer_id', $this->user()->id)],
            'model_id' => ['nullable', 'string', 'max:100'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return [
            'image' => 'photo',
            'length_m' => 'length',
            'width_m' => 'width',
            'height_m' => 'height',
            'project_id' => 'room',
        ];
    }
}
