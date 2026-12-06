<?php

namespace App\Concerns;

use App\Support\FloorPlan;
use Illuminate\Validation\Validator;

/**
 * Validation for a room's floor plan: rows of half-metre squares, '#' for
 * floor and '.' for none, that must join up into one room.
 */
trait FloorPlanRules
{
    /**
     * @return array<string, array<int, string>>
     */
    protected function floorPlanRules(): array
    {
        return [
            'floor_plan' => ['nullable', 'array'],
            'floor_plan.rows' => ['required_with:floor_plan', 'array', 'min:1', 'max:60'],
            'floor_plan.rows.*' => ['string', 'regex:/^[#.]{1,60}$/'],
        ];
    }

    /**
     * Every floor square must join the rest, with at least one square of floor.
     */
    protected function checkFloorPlan(Validator $validator): void
    {
        $rows = $this->input('floor_plan.rows');

        if ($validator->errors()->hasAny(['floor_plan', 'floor_plan.rows', 'floor_plan.rows.*']) || ! is_array($rows)) {
            return;
        }

        if (! FloorPlan::isConnected(array_values($rows))) {
            $validator->errors()->add('floor_plan', 'Every floor square must join up with the rest of the room.');
        }
    }
}
