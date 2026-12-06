<?php

namespace App\Http\Requests\Customer;

use App\Enums\DesignBudget;
use App\Enums\DesignColour;
use App\Enums\DesignStyle;
use App\Models\DesignProject;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class SuggestRoomDesignRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('update', $this->project());
    }

    /**
     * The customer's filters (style, colours, condition, budget), the room
     * size the editor measured (needed for uploaded rooms, which have no
     * typed dimensions), and the pieces already placed, which the AI must
     * keep where they are.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'style' => ['nullable', Rule::enum(DesignStyle::class)],
            'colours' => ['present', 'array'],
            'colours.*' => ['distinct', Rule::enum(DesignColour::class)],
            'condition' => ['required', 'string', 'in:any,new,second_hand'],
            'budget' => ['required', Rule::enum(DesignBudget::class)],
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
     * "No preference" means any colour, so it cannot be picked with a colour.
     *
     * @return array<int, callable(Validator): void>
     */
    public function after(): array
    {
        return [
            function (Validator $validator) {
                $colours = (array) $this->input('colours', []);

                if (count($colours) > 1 && in_array(DesignColour::NoPreference->value, $colours, true)) {
                    $validator->errors()->add('colours', 'Choose colours or “No Preference”, not both.');
                }
            },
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
     * The customer's choices, as words the AI understands. No colours means any colour.
     *
     * @return array{style: ?string, colours: array<int, string>, condition: string, budget: DesignBudget}
     */
    public function preferences(): array
    {
        return [
            'style' => $this->enum('style', DesignStyle::class)?->brief(),
            'colours' => collect($this->validated('colours'))
                ->map(fn (string $value) => DesignColour::from($value))
                ->reject(fn (DesignColour $colour) => $colour === DesignColour::NoPreference)
                ->map(fn (DesignColour $colour) => $colour->label())
                ->values()
                ->all(),
            'condition' => $this->validated('condition'),
            'budget' => DesignBudget::from($this->validated('budget')),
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
