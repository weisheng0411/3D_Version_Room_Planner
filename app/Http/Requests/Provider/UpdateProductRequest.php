<?php

namespace App\Http\Requests\Provider;

use App\Concerns\ProductValidationRules;
use App\Models\Product;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class UpdateProductRequest extends FormRequest
{
    use ProductValidationRules;

    public function authorize(): bool
    {
        return $this->user()->can('update', $this->product());
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return $this->productRules(requiresModel: false);
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return $this->productMessages();
    }

    private function product(): Product
    {
        /** @var Product */
        return $this->route('product');
    }
}
