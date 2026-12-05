<?php

namespace App\Http\Requests\Customer;

use App\Enums\DesignColour;
use App\Enums\DesignNeed;
use App\Enums\DesignStyle;
use App\Enums\ProductStatus;
use App\Models\DesignProject;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SuggestRoomDesignRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('update', $this->project());
    }

    /**
     * The customer's wishes, the room size the editor measured (needed for
     * uploaded rooms, which have no typed dimensions), and the pieces already
     * placed, which the AI must keep where they are.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'style' => ['nullable', Rule::enum(DesignStyle::class)],
            'colours' => ['present', 'array', 'max:3'],
            'colours.*' => ['distinct', Rule::enum(DesignColour::class)],
            'required_products' => ['present', 'array', 'max:8'],
            'required_products.*' => [
                'integer',
                'distinct',
                Rule::exists('products', 'id')->where('status', ProductStatus::Published->value)->whereNotNull('model_path'),
            ],
            'condition' => ['required', 'string', 'in:any,new,second_hand'],
            'needs' => ['present', 'array'],
            'needs.*' => ['distinct', Rule::enum(DesignNeed::class)],
            'room.length' => ['required', 'numeric', 'between:0.5,100'],
            'room.width' => ['required', 'numeric', 'between:0.5,100'],
            'room.height' => ['required', 'numeric', 'between:1,20'],
            'pieces' => ['present', 'array', 'max:300'],
            'pieces.*.product_id' => ['required', 'integer'],
            'pieces.*.x' => ['required', 'numeric', 'between:-500,500'],
            'pieces.*.z' => ['required', 'numeric', 'between:-500,500'],
            'pieces.*.rotation' => ['required', 'numeric', 'between:-360,360'],
            'pieces.*.scale_x' => ['required', 'numeric', 'between:0.1,10'],
            'pieces.*.scale_z' => ['required', 'numeric', 'between:0.1,10'],
        ];
    }

    /**
     * The room size to design for: the typed dimensions when the project has
     * them, otherwise what the editor measured from the uploaded model.
     *
     * @return array{length: float, width: float, height: float}
     */
    public function room(): array
    {
        $project = $this->project();

        return [
            'length' => (float) ($project->room_length_m ?? $this->input('room.length')),
            'width' => (float) ($project->room_width_m ?? $this->input('room.width')),
            'height' => (float) ($project->room_height_m ?? $this->input('room.height')),
        ];
    }

    /**
     * The customer's choices, as words the AI understands.
     *
     * @return array{style: ?string, colours: array<int, string>, required_products: array<int, int>, condition: string, needs: array<int, string>}
     */
    public function preferences(): array
    {
        return [
            'style' => $this->enum('style', DesignStyle::class)?->label(),
            'colours' => array_map(fn (string $value) => DesignColour::from($value)->label(), $this->validated('colours')),
            'required_products' => array_map(intval(...), $this->validated('required_products')),
            'condition' => $this->validated('condition'),
            'needs' => array_map(fn (string $value) => DesignNeed::from($value)->label(), $this->validated('needs')),
        ];
    }

    /**
     * @return array<int, array{product_id: int, x: float, z: float, rotation: float, scale_x: float, scale_z: float}>
     */
    public function pieces(): array
    {
        return collect($this->validated('pieces'))
            ->map(fn (array $piece) => [
                'product_id' => (int) $piece['product_id'],
                'x' => (float) $piece['x'],
                'z' => (float) $piece['z'],
                'rotation' => (float) $piece['rotation'],
                'scale_x' => (float) $piece['scale_x'],
                'scale_z' => (float) $piece['scale_z'],
            ])
            ->all();
    }

    private function project(): DesignProject
    {
        /** @var DesignProject */
        return $this->route('project');
    }
}
