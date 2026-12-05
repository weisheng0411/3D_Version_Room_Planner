<?php

namespace App\Http\Requests\Provider;

use App\Concerns\ProductValidationRules;
use App\Models\Product;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class StoreProductRequest extends FormRequest
{
    use ProductValidationRules;

    public function authorize(): bool
    {
        return $this->user()->can('create', Product::class);
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return $this->productRules(requiresModel: true);
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return $this->productMessages();
    }
}
