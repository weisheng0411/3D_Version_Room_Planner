<?php

namespace App\Support;

use App\Enums\FloorFinish;

/**
 * How a room built from a photo looks: wall colour, floor finish, and its
 * windows and doors. Whatever the AI read or the customer typed, the result
 * is always drawable: a valid colour and finish, and every opening inside its
 * wall and below the ceiling.
 *
 * Walls use the editor's coordinates: back is z = -width/2 (the wall facing
 * the camera in the photo), front is z = +width/2, left is x = -length/2 and
 * right is x = +length/2. An opening's offset is the position of its centre
 * along the wall: x for back and front, z for left and right.
 */
class RoomStyle
{
    public const WALLS = ['back', 'left', 'right', 'front'];

    public const OPENING_TYPES = ['window', 'door'];

    public const DEFAULT_WALL_COLOUR = '#f7f2ea';

    private const MAX_OPENINGS = 8;

    /**
     * @param  array<string, mixed>  $style
     * @return array{wall_colour: string, floor: string, openings: list<array{type: string, wall: string, offset: float, width: float, height: float, bottom: float}>}
     */
    public static function normalise(array $style, float $length, float $width, float $height): array
    {
        $colour = is_string($style['wall_colour'] ?? null) ? strtolower(trim($style['wall_colour'])) : '';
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

        return [
            'wall_colour' => preg_match('/^#[0-9a-f]{6}$/', $colour) === 1 ? $colour : self::DEFAULT_WALL_COLOUR,
            'floor' => $floor->value,
            'openings' => $openings,
        ];
    }

    private static function between(float $value, float $min, float $max): float
    {
        return max($min, min($max, $value));
    }
}
