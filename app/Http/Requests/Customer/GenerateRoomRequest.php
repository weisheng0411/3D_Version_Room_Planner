<?php

namespace App\Http\Requests\Customer;

use App\Models\DesignProject;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class GenerateRoomRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('create', DesignProject::class);
    }

    /**
     * A photo of the room and the new project's name and optional budget.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'image' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:10240'],
            'name' => ['required', 'string', 'max:120'],
            'budget' => ['nullable', 'numeric', 'decimal:0,2', 'min:0', 'max:9999999'],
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
        ];
    }
}
