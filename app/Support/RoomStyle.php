<?php

namespace App\Support;

use App\Enums\FloorFinish;

/**
 * How a room built from a photo looks: the colour of each wall, painted
 * stripes across them, floor finish, and its
 * windows and doors. Whatever the AI read or the customer typed, the result
 * is always drawable: a valid colour and finish, and every opening inside its
 * wall and below the ceiling.
 *
 * Walls use the editor's coordinates: back is z = -width/2 (the wall facing
 * the camera in the photo), front is z = +width/2, left is x = -length/2 and
 * right is x = +length/2. An opening's offset is the position of its centre
 * along the wall: x for back and front, z for left and right.
 *
 * A stripe is a painted band across a wall. Its centre line passes through
 * the point `offset` metres along the wall (as for openings) and `height`
 * metres above the floor, at `angle` degrees: 0 is level, 90 upright, and a
 * positive angle rises towards the far end of the wall's axis (+x or +z).
 */
class RoomStyle
{
    public const WALLS = ['back', 'left', 'right', 'front'];

    public const OPENING_TYPES = ['window', 'door'];

    public const DEFAULT_WALL_COLOUR = '#f7f2ea';

    private const MAX_OPENINGS = 8;

    public const MAX_STRIPES = 8;

    /**
     * @param  array<string, mixed>  $style
     * @return array{wall_colour: string, wall_colours: array{back: string, left: string, right: string, front: string}, wall_stripes: list<array{wall: string, colour: string, offset: float, height: float, angle: float, thickness: float}>, floor: string, openings: list<array{type: string, wall: string, offset: float, width: float, height: float, bottom: float}>}
     */
    public static function normalise(array $style, float $length, float $width, float $height): array
    {
        $colour = self::colour($style['wall_colour'] ?? null) ?? self::DEFAULT_WALL_COLOUR;
        $given = is_array($style['wall_colours'] ?? null) ? $style['wall_colours'] : [];
        $wallColours = [];

        // A wall without its own colour (or one the photo does not show) gets the main colour.
        foreach (self::WALLS as $wall) {
            $wallColours[$wall] = self::colour($given[$wall] ?? null) ?? $colour;
        }

        $floor = FloorFinish::tryFrom((string) ($style['floor'] ?? '')) ?? FloorFinish::LightWood;
        $openings = [];

        foreach (array_slice(is_array($style['openings'] ?? null) ? $style['openings'] : [], 0, self::MAX_OPENINGS) as $opening) {
            if (! is_array($opening) || ! in_array($opening['type'] ?? null, self::OPENING_TYPES, true) || ! in_array($opening['wall'] ?? null, self::WALLS, true)) {
                continue;
            }

            $isDoor = $opening['type'] === 'door';
            $wallLength = in_array($opening['wall'], ['back', 'front'], true) ? $length : $width;
            $openingWidth = self::between((float) ($opening['width'] ?? ($isDoor ? 0.9 : 1.2)), 0.3, max(0.3, $wallLength - 0.2));
            $bottom = $isDoor ? 0.0 : self::between((float) ($opening['bottom'] ?? 0.9), 0.0, max(0.0, $height - 0.4));
            $openingHeight = self::between((float) ($opening['height'] ?? ($isDoor ? 2.1 : 1.2)), 0.3, max(0.3, $height - $bottom - 0.05));
            $reach = max(0.0, $wallLength / 2 - $openingWidth / 2 - 0.05);

            $openings[] = [
                'type' => $opening['type'],
                'wall' => $opening['wall'],
                'offset' => round(self::between((float) ($opening['offset'] ?? 0), -$reach, $reach), 2),
                'width' => round($openingWidth, 2),
                'height' => round($openingHeight, 2),
                'bottom' => round($bottom, 2),
            ];
        }

        $stripes = [];

        foreach (array_slice(is_array($style['wall_stripes'] ?? null) ? $style['wall_stripes'] : [], 0, self::MAX_STRIPES) as $stripe) {
            $stripeColour = is_array($stripe) ? self::colour($stripe['colour'] ?? null) : null;

            if ($stripeColour === null || ! in_array($stripe['wall'] ?? null, self::WALLS, true)) {
                continue;
            }

            $reach = (in_array($stripe['wall'], ['back', 'front'], true) ? $length : $width) / 2;

            $stripes[] = [
                'wall' => $stripe['wall'],
                'colour' => $stripeColour,
                'offset' => round(self::between((float) ($stripe['offset'] ?? 0), -$reach, $reach), 2),
                'height' => round(self::between((float) ($stripe['height'] ?? $height / 2), 0.0, $height), 2),
                'angle' => round(self::between((float) ($stripe['angle'] ?? 0), -90.0, 90.0)),
                'thickness' => round(self::between((float) ($stripe['thickness'] ?? 0.2), 0.02, min(2.0, $height)), 2),
            ];
        }

        return [
            'wall_colour' => $colour,
            'wall_colours' => $wallColours,
            'wall_stripes' => $stripes,
            'floor' => $floor->value,
            'openings' => $openings,
        ];
    }

    /**
     * A colour as a lower-case hex code, or null when it is not one.
     */
    private static function colour(mixed $value): ?string
    {
        $colour = is_string($value) ? strtolower(trim($value)) : '';

        return preg_match('/^#[0-9a-f]{6}$/', $colour) === 1 ? $colour : null;
    }

    private static function between(float $value, float $min, float $max): float
    {
        return max($min, min($max, $value));
    }
}
