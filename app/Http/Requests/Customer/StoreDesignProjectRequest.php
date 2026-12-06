<?php

namespace App\Http\Requests\Customer;

use App\Concerns\FloorPlanRules;
use App\Enums\DesignBudget;
use App\Enums\RoomSource;
use App\Models\DesignProject;
use App\Rules\GltfModel;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class StoreDesignProjectRequest extends FormRequest
{
    use FloorPlanRules;

    public function authorize(): bool
    {
        return $this->user()->can('create', DesignProject::class);
    }

    /**
     * A room is either typed dimensions in metres or an uploaded glTF model.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $fromDimensions = Rule::requiredIf($this->input('room_source') === RoomSource::Dimensions->value);

        return [
            'name' => ['required', 'string', 'max:120'],
            'room_source' => ['required', Rule::enum(RoomSource::class)],
            'room_length_m' => [$fromDimensions, 'nullable', 'numeric', 'min:1', 'max:30'],
            'room_width_m' => [$fromDimensions, 'nullable', 'numeric', 'min:1', 'max:30'],
            'room_height_m' => [$fromDimensions, 'nullable', 'numeric', 'min:2', 'max:6'],
            'room_model' => [
                Rule::requiredIf($this->input('room_source') === RoomSource::Upload->value),
                'nullable', 'file', 'extensions:glb,gltf', new GltfModel,
            ],
            'budget' => ['nullable', 'numeric', 'decimal:0,2', 'min:0', 'max:9999999'],
            'budget_range' => ['nullable', Rule::enum(DesignBudget::class)],
            ...$this->floorPlanRules(),
        ];
    }

    /**
     * @return array<int, callable>
     */
    public function after(): array
    {
        return [fn (Validator $validator) => $this->checkFloorPlan($validator)];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return [
            'room_length_m' => 'length',
            'room_width_m' => 'width',
            'room_height_m' => 'height',
            'room_model' => 'room model',
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'room_model.required' => 'Upload your room as a .glb or .gltf file.',
            'room_model.extensions' => 'The room model must be a .glb or .gltf file.',
        ];
    }
}
