<?php

namespace App\Services;

use App\Enums\FloorFinish;
use App\Exceptions\AiServiceException;
use App\Support\FloorPlan;
use App\Support\RoomStyle;
use Illuminate\Support\Str;

/**
 * Reads a room photo with the AI: roughly how big the room is, the colour
 * of its walls, its floor, and where its windows and doors are. A photo
 * cannot be measured exactly, so the customer always checks the result
 * before a room is built from it.
 */
class RoomPhotoAnalyser
{
    public function __construct(protected GeminiService $gemini) {}

    /**
     * @return array{is_room: bool, room_type: string, summary: string, length: float, width: float, height: float, floor_plan: array{cell: float, rows: list<string>}|null, style: array{wall_colour: string, wall_colours: array{back: string, left: string, right: string, front: string}, wall_stripes: list<array{wall: string, colour: string, offset: float, height: float, angle: float, thickness: float}>, floor: string, openings: list<array{type: string, wall: string, offset: float, width: float, height: float, bottom: float}>}}
     *
     * @throws AiServiceException
     */
    public function analyse(string $photo, string $mimeType): array
    {
        $answer = $this->gemini->generateJson(
            $this->systemInstruction(),
            'Describe the room in this photo.',
            $this->schema(),
            [['mime_type' => $mimeType, 'data' => $photo]],
            config('services.gemini.photo_models'),
            steady: true,
        );

        $length = $this->between($answer['length_m'] ?? null, 1.5, 15.0, 4.0);
        $width = $this->between($answer['width_m'] ?? null, 1.5, 15.0, 3.5);
        $height = $this->between($answer['height_m'] ?? null, 2.2, 5.0, 2.8);

        $openings = collect(is_array($answer['openings'] ?? null) ? $answer['openings'] : [])
            ->filter(fn ($opening) => is_array($opening))
            ->map(function (array $opening) use ($length, $width) {
                $position = $this->between($opening['position'] ?? null, 0.0, 1.0, 0.5);
                $wall = $opening['wall'] ?? null;

                return [
                    'type' => $opening['type'] ?? null,
                    'wall' => $wall,
                    'offset' => match ($wall) {
                        'left', 'right' => (0.5 - $position) * $width,
                        default => ($position - 0.5) * $length,
                    },
                    'width' => $opening['width_m'] ?? null,
                    'height' => $opening['height_m'] ?? null,
                    'bottom' => $opening['bottom_m'] ?? null,
                ];
            })
            ->values()
            ->all();

        // Stripes use the same positions along a wall as openings. On a side wall the photo's
        // "towards the back" is towards -z, so a stripe rising that way gets a negative angle.
        $stripes = collect(is_array($answer['wall_stripes'] ?? null) ? $answer['wall_stripes'] : [])
            ->filter(fn ($stripe) => is_array($stripe))
            ->map(function (array $stripe) use ($length, $width) {
                $position = $this->between($stripe['position'] ?? null, 0.0, 1.0, 0.5);
                $wall = $stripe['wall'] ?? null;
                $isSideWall = in_array($wall, ['left', 'right'], true);
                $angle = $this->between($stripe['angle_deg'] ?? null, -90.0, 90.0, 0.0);

                return [
                    'wall' => $wall,
                    'colour' => $stripe['colour'] ?? null,
                    'offset' => $isSideWall ? (0.5 - $position) * $width : ($position - 0.5) * $length,
                    'height' => $stripe['height_m'] ?? null,
                    'angle' => $isSideWall ? -$angle : $angle,
                    'thickness' => $stripe['thickness_m'] ?? null,
                ];
            })
            ->values()
            ->all();

        return [
            'is_room' => (bool) ($answer['is_room'] ?? true),
            'room_type' => Str::limit(is_string($answer['room_type'] ?? null) ? trim($answer['room_type']) : '', 40),
            'summary' => Str::limit(is_string($answer['summary'] ?? null) ? trim($answer['summary']) : '', 300),
            'length' => round($length, 1),
            'width' => round($width, 1),
            'height' => round($height, 1),
            'floor_plan' => ($answer['shape'] ?? null) === 'l_shape'
                ? FloorPlan::withCutCorner(
                    round($length, 1),
                    round($width, 1),
                    (string) ($answer['missing_corner'] ?? ''),
                    $this->between($answer['cut_length_m'] ?? null, 0.5, $length - 0.5, $length / 2),
                    $this->between($answer['cut_width_m'] ?? null, 0.5, $width - 0.5, $width / 2),
                )
                : null,
            'style' => RoomStyle::normalise([
                'wall_colour' => $answer['wall_colour'] ?? null,
                'wall_colours' => $answer['wall_colours'] ?? null,
                'wall_stripes' => $stripes,
                'floor' => $answer['floor'] ?? null,
                'openings' => $openings,
            ], $length, $width, $height),
        ];
    }

    protected function systemInstruction(): string
    {
        return <<<'TEXT'
        You read a photo of a room for a 3D room planner in Malaysia. A simple box-shaped copy of the room is built from your answer, so describe the room's shell only: its size, walls, floor, windows and doors. Ignore furniture.

        Name the walls from the camera's point of view:
        - back: the wall facing the camera, at the far end of the room.
        - left and right: the side walls on the photo's left and right.
        - front: the wall behind the camera. It is usually not visible; only mention it if you can see it.

        Size, in metres:
        - length_m: how long the back wall is, from the left wall to the right wall.
        - width_m: how deep the room is, from the camera side to the back wall.
        - height_m: floor to ceiling.
        A photo cannot be measured exactly, so estimate from things of known size: an interior door is about 2.1 m high and 0.8 to 0.9 m wide, ceilings in Malaysian homes are usually 2.7 to 3.0 m, floor tiles are often 0.6 m square, wood floor planks about 0.2 m wide, a light switch sits about 1.2 m up, a single bed is 0.9 m wide. The customer checks and corrects your numbers.

        wall_colour: the main wall colour as a hex code such as #c8c6cc, as it would look in even daylight; ignore shadows and bright sunlight patches.
        wall_colours: the colour of each wall (back, left, right, front) the same way. Walls are often painted differently, such as a dark wall next to an orange feature wall, so look at each wall on its own and give the colour covering most of it, not the colour of the room as a whole. Use wall_colour for a wall the photo does not show.
        wall_stripes: painted stripes, bands or blocks of another colour across a wall, such as yellow diagonal stripes on a grey wall or a coloured band along the middle. Not windows, doors, furniture, shadows or light. Leave the list empty when the walls are plain. For each, up to 8:
        - wall: back, left, right or front.
        - colour: hex code, as it would look in even daylight.
        - position and height_m: one point on the stripe's centre line. position is along the wall from 0 to 1, the same as for openings; height_m is how high that point is above the floor.
        - angle_deg: the stripe's slope as if you stood facing that wall: 0 is level, 90 upright; positive when it rises towards the 1 end of the wall, negative when it falls.
        - thickness_m: how wide the stripe is, measured across it.
        floor: the closest of light_wood, dark_wood, tile, concrete, carpet.

        openings: every window and door you can see. For each:
        - type: window or door; a glass sliding door to a balcony counts as a door.
        - wall: back, left, right or front.
        - position: where its centre is along that wall, from 0 to 1. On the back wall 0 is the left end and 1 the right end. On the left and right walls 0 is the end nearest the camera and 1 is the corner at the back wall.
        - width_m and height_m: its size.
        - bottom_m: height of its lower edge above the floor; 0 for doors.

        shape: rectangle for a plain four-walled room, or l_shape when one corner of the room is missing, such as a wall that steps in to make an alcove, a corridor arm or a kitchen nook. length_m and width_m are then the full outer size. Only answer l_shape when the photo clearly shows the step in the wall; otherwise answer rectangle.
        missing_corner (l_shape only): which corner of the outer rectangle has no floor: back_left, back_right, front_left or front_right.
        cut_length_m and cut_width_m (l_shape only): how far the missing part reaches along the length and along the width.

        room_type: what the room seems to be for, such as bedroom, living room, study or empty room.
        summary: one plain sentence describing the room, such as "An empty room with light grey walls, a wood floor and one window on the right."
        If the photo does not show the inside of a room, set is_room to false.
        TEXT;
    }

    /**
     * @return array<string, mixed>
     */
    protected function schema(): array
    {
        return [
            'type' => 'object',
            'properties' => [
                'is_room' => ['type' => 'boolean'],
                'room_type' => ['type' => 'string'],
                'summary' => ['type' => 'string'],
                'length_m' => ['type' => 'number'],
                'width_m' => ['type' => 'number'],
                'height_m' => ['type' => 'number'],
                'wall_colour' => ['type' => 'string', 'description' => 'Hex colour such as #c8c6cc.'],
                'wall_colours' => [
                    'type' => 'object',
                    'properties' => array_fill_keys(RoomStyle::WALLS, ['type' => 'string', 'description' => 'Hex colour such as #c8c6cc.']),
                    'required' => RoomStyle::WALLS,
                ],
                'wall_stripes' => [
                    'type' => 'array',
                    'items' => [
                        'type' => 'object',
                        'properties' => [
                            'wall' => ['type' => 'string', 'enum' => RoomStyle::WALLS],
                            'colour' => ['type' => 'string', 'description' => 'Hex colour such as #e0a030.'],
                            'position' => ['type' => 'number'],
                            'height_m' => ['type' => 'number'],
                            'angle_deg' => ['type' => 'number'],
                            'thickness_m' => ['type' => 'number'],
                        ],
                        'required' => ['wall', 'colour', 'position', 'height_m', 'angle_deg', 'thickness_m'],
                    ],
                ],
                'floor' => ['type' => 'string', 'enum' => array_column(FloorFinish::cases(), 'value')],
                'shape' => ['type' => 'string', 'enum' => ['rectangle', 'l_shape']],
                'missing_corner' => ['type' => 'string', 'enum' => FloorPlan::CORNERS],
                'cut_length_m' => ['type' => 'number'],
                'cut_width_m' => ['type' => 'number'],
                'openings' => [
                    'type' => 'array',
                    'items' => [
                        'type' => 'object',
                        'properties' => [
                            'type' => ['type' => 'string', 'enum' => RoomStyle::OPENING_TYPES],
                            'wall' => ['type' => 'string', 'enum' => RoomStyle::WALLS],
                            'position' => ['type' => 'number'],
                            'width_m' => ['type' => 'number'],
                            'height_m' => ['type' => 'number'],
                            'bottom_m' => ['type' => 'number'],
                        ],
                        'required' => ['type', 'wall', 'position', 'width_m', 'height_m', 'bottom_m'],
                    ],
                ],
            ],
            'required' => ['is_room', 'room_type', 'summary', 'length_m', 'width_m', 'height_m', 'wall_colour', 'wall_colours', 'wall_stripes', 'floor', 'shape', 'openings'],
        ];
    }

    private function between(mixed $value, float $min, float $max, float $fallback): float
    {
        return is_numeric($value) ? max($min, min($max, (float) $value)) : $fallback;
    }
}
