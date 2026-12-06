<?php

namespace App\Http\Requests\Customer;

use App\Concerns\FloorPlanRules;
use App\Enums\FloorFinish;
use App\Models\DesignProject;
use App\Support\RoomStyle;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class StoreRoomFromPhotoRequest extends FormRequest
{
    use FloorPlanRules;

    public function authorize(): bool
    {
        return $this->user()->can('create', DesignProject::class);
    }

    /**
     * The room as the customer confirmed it after the AI read their photo.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'draft' => ['required', 'string', 'uuid'],
            'name' => ['required', 'string', 'max:120'],
            'room_length_m' => ['required', 'numeric', 'min:1', 'max:30'],
            'room_width_m' => ['required', 'numeric', 'min:1', 'max:30'],
            'room_height_m' => ['required', 'numeric', 'min:2', 'max:6'],
            'wall_colour' => ['required', 'string', 'regex:/^#[0-9a-fA-F]{6}$/'],
            'floor' => ['required', Rule::enum(FloorFinish::class)],
            'openings' => ['present', 'array', 'max:8'],
            'openings.*.type' => ['required', Rule::in(RoomStyle::OPENING_TYPES)],
            'openings.*.wall' => ['required', Rule::in(RoomStyle::WALLS)],
            'openings.*.offset' => ['required', 'numeric', 'between:-15,15'],
            'openings.*.width' => ['required', 'numeric', 'between:0.3,15'],
            'openings.*.height' => ['required', 'numeric', 'between:0.3,6'],
            'openings.*.bottom' => ['required', 'numeric', 'between:0,6'],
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
            'wall_colour' => 'wall colour',
        ];
    }

    /**
     * The look of the room, with every window and door fitted inside its wall.
     *
     * @return array{wall_colour: string, floor: string, openings: list<array{type: string, wall: string, offset: float, width: float, height: float, bottom: float}>}
     */
    public function style(): array
    {
        return RoomStyle::normalise(
            $this->safe()->only(['wall_colour', 'floor', 'openings']),
            (float) $this->validated('room_length_m'),
            (float) $this->validated('room_width_m'),
            (float) $this->validated('room_height_m'),
        );
    }
}
