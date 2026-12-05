<?php

namespace App\Services;

/**
 * Turns "this sofa against the left wall, that table in front of it" into
 * exact positions. Pieces go flush against walls facing into the room,
 * companions go in front of or beside their anchor, nothing overlaps, and
 * the floor in front of beds, sofas, desks and storage stays walkable.
 *
 * Coordinates match the editor: the room is centred at x = 0, z = 0, x runs
 * along the length and z along the width. At rotation 0 a piece's length
 * lies along x and its front faces +z; rotation is in degrees about Y.
 */
class RoomLayoutPlanner
{
    /** The spots the AI may choose from. */
    public const SPOTS = [
        'back_wall', 'front_wall', 'left_wall', 'right_wall', 'any_wall',
        'corner', 'centre',
        'with_bed', 'with_sofa', 'with_desk', 'with_table',
    ];

    /** Pieces that belong against a wall and need free floor in front. */
    private const WALL_CATEGORIES = ['bed', 'sofa', 'desk', 'storage'];

    /** Floor kept free in front of wall pieces, in metres. */
    private const WALKWAY = 0.6;

    /** Space left between a piece and the one it sits beside. */
    private const BESIDE_GAP = 0.05;

    private const STEP = 0.05;

    /** Ignore contact closer than 5 mm, matching the editor's fit check. */
    private const TOUCHING = 0.005;

    private float $halfLength;

    private float $halfWidth;

    /** @var list<array{x: float, z: float, half_x: float, half_z: float, rotation: int, length: float, width: float, category: string, keep_clear: ?array{x: float, z: float, half_x: float, half_z: float}, clear_below: ?float}> */
    private array $placed = [];

    /**
     * Place pieces in order of importance: walls and free spots first, then
     * the pieces that go with them. A piece that cannot fit anywhere without
     * overlapping is left out (null).
     *
     * @param  array{length: float, width: float}  $room
     * @param  array<int, array{x: float, z: float, rotation: float, length: float, width: float, category: string, clear_below?: float}>  $existing  Pieces already in the room and parts of the room itself; they never move. With clear_below (the floor in front of a window), only pieces lower than that may stand there.
     * @param  array<int, array{category: string, length: float, width: float, height?: float, spot: ?string}>  $pieces
     * @return array<int, array{x: float, z: float, rotation: int}|null> Keyed like $pieces.
     */
    public function place(array $room, array $existing, array $pieces): array
    {
        $this->halfLength = $room['length'] / 2;
        $this->halfWidth = $room['width'] / 2;
        $this->placed = [];

        foreach ($existing as $piece) {
            $this->remember($piece['x'], $piece['z'], (int) round($piece['rotation']), $piece['length'], $piece['width'], $piece['category'], withWalkway: false, clearBelow: $piece['clear_below'] ?? null);
        }

        $order = collect($pieces)
            ->sortBy(fn (array $piece) => str_starts_with($this->spotFor($piece), 'with_') ? 1 : 0)
            ->keys();

        $positions = [];

        foreach ($order as $key) {
            $positions[$key] = $this->placeOne($pieces[$key]);
        }

        ksort($positions);

        return $positions;
    }

    /**
     * @param  array{category: string, length: float, width: float, spot: ?string}  $piece
     * @return array{x: float, z: float, rotation: int}|null
     */
    private function placeOne(array $piece): ?array
    {
        foreach ($this->spotsToTry($piece) as $spot) {
            foreach ($this->candidates($spot, $piece) as [$x, $z, $rotation, $isCompanion]) {
                if ($this->fits($x, $z, $rotation, $piece, $isCompanion)) {
                    $this->remember($x, $z, $rotation, $piece['length'], $piece['width'], $piece['category'], withWalkway: ! $isCompanion);

                    return ['x' => round($x, 3), 'z' => round($z, 3), 'rotation' => $rotation];
                }
            }
        }

        return null;
    }

    /**
     * The AI's spot first, then sensible fallbacks for the kind of piece.
     *
     * @param  array{category: string, length: float, width: float, spot: ?string}  $piece
     * @return list<string>
     */
    private function spotsToTry(array $piece): array
    {
        $fallbacks = match ($piece['category']) {
            'bed', 'sofa', 'desk', 'storage' => ['any_wall', 'corner', 'centre'],
            'chair' => ['with_desk', 'with_table', 'with_sofa', 'corner', 'any_wall', 'centre'],
            'table' => ['with_sofa', 'centre', 'any_wall'],
            'rug' => ['with_sofa', 'with_bed', 'with_table', 'centre'],
            'lighting' => ['with_sofa', 'with_bed', 'with_desk', 'corner', 'any_wall'],
            default => ['corner', 'any_wall', 'centre'],
        };

        return array_values(array_unique([$this->spotFor($piece), ...$fallbacks]));
    }

    /**
     * @param  array{category: string, length: float, width: float, spot: ?string}  $piece
     */
    private function spotFor(array $piece): string
    {
        if (in_array($piece['spot'], self::SPOTS, true)) {
            return $piece['spot'];
        }

        return in_array($piece['category'], self::WALL_CATEGORIES, true) ? 'any_wall' : 'corner';
    }

    /**
     * Positions to try for one spot, best first: [x, z, rotation, is companion].
     *
     * @param  array{category: string, length: float, width: float, spot: ?string}  $piece
     * @return iterable<array{0: float, 1: float, 2: int, 3: bool}>
     */
    private function candidates(string $spot, array $piece): iterable
    {
        return match (true) {
            str_ends_with($spot, '_wall') => $this->wallCandidates($spot, $piece),
            $spot === 'corner' => $this->cornerCandidates($piece),
            $spot === 'centre' => $this->centreCandidates($piece),
            default => $this->companionCandidates(substr($spot, 5), $piece),
        };
    }

    /**
     * Flush against a wall, facing into the room, as central as there is room for.
     *
     * @param  array{category: string, length: float, width: float, spot: ?string}  $piece
     * @return iterable<array{0: float, 1: float, 2: int, 3: bool}>
     */
    private function wallCandidates(string $spot, array $piece): iterable
    {
        $walls = $this->wallsByLength();

        if ($spot !== 'any_wall') {
            $walls = [substr($spot, 0, -5)];
        }

        foreach ($walls as $wall) {
            foreach ($this->alongWall($wall, $piece['length']) as $along) {
                yield [...$this->onWall($wall, $along, $piece['width']), false];
            }
        }
    }

    /**
     * @param  array{category: string, length: float, width: float, spot: ?string}  $piece
     * @return iterable<array{0: float, 1: float, 2: int, 3: bool}>
     */
    private function cornerCandidates(array $piece): iterable
    {
        foreach ($this->wallsByLength() as $wall) {
            $end = $this->halfWall($wall) - $piece['length'] / 2;

            if ($end < 0) {
                continue;
            }

            foreach ([-$end, $end] as $along) {
                yield [...$this->onWall($wall, $along, $piece['width']), false];
            }
        }
    }

    /**
     * Free floor nearest the middle of the room.
     *
     * @param  array{category: string, length: float, width: float, spot: ?string}  $piece
     * @return iterable<array{0: float, 1: float, 2: int, 3: bool}>
     */
    private function centreCandidates(array $piece): iterable
    {
        $rotation = $piece['length'] > $piece['width'] && $this->halfWidth > $this->halfLength ? 90 : 0;
        [$halfX, $halfZ] = $this->halfExtents($piece['length'], $piece['width'], $rotation);
        $points = [];

        foreach ($this->steps($this->halfLength - $halfX, 0.1) as $x) {
            foreach ($this->steps($this->halfWidth - $halfZ, 0.1) as $z) {
                $points[] = [$x, $z];
            }
        }

        usort($points, fn (array $a, array $b) => ($a[0] ** 2 + $a[1] ** 2) <=> ($b[0] ** 2 + $b[1] ** 2));

        foreach ($points as [$x, $z]) {
            yield [$x, $z, $rotation, false];
        }
    }

    /**
     * In front of or beside the most recent piece of the anchor category.
     * Chairs face their desk or table; coffee tables and rugs sit in front
     * of the sofa or bed; everything else stands beside it.
     *
     * @param  array{category: string, length: float, width: float, spot: ?string}  $piece
     * @return iterable<array{0: float, 1: float, 2: int, 3: bool}>
     */
    private function companionCandidates(string $anchorCategory, array $piece): iterable
    {
        $anchor = collect($this->placed)->last(fn (array $placed) => $placed['category'] === $anchorCategory);

        if ($anchor === null) {
            return;
        }

        $angle = deg2rad($anchor['rotation']);
        $front = [round(sin($angle), 6), round(cos($angle), 6)];
        $side = [round(cos($angle), 6), round(-sin($angle), 6)];

        $inFront = match ($piece['category']) {
            'chair' => in_array($anchorCategory, ['desk', 'table'], true) ? 0.05 : null,
            'table' => in_array($anchorCategory, ['sofa', 'bed'], true) ? 0.4 : null,
            'rug' => -0.15,
            default => null,
        };

        if ($inFront !== null) {
            $distance = $anchor['width'] / 2 + $inFront + $piece['width'] / 2;
            $rotation = $piece['category'] === 'chair' ? ($anchor['rotation'] + 180) % 360 : $anchor['rotation'];

            foreach ($this->steps(max(0, $anchor['length'] / 2), self::STEP) as $shift) {
                yield [
                    $anchor['x'] + $front[0] * $distance + $side[0] * $shift,
                    $anchor['z'] + $front[1] * $distance + $side[1] * $shift,
                    $rotation,
                    true,
                ];
            }

            return;
        }

        $sideways = $anchor['length'] / 2 + self::BESIDE_GAP + $piece['length'] / 2;
        $backAligned = $anchor['width'] / 2 - $piece['width'] / 2;

        foreach ([1, -1] as $direction) {
            yield [
                $anchor['x'] + $side[0] * $sideways * $direction - $front[0] * $backAligned,
                $anchor['z'] + $side[1] * $sideways * $direction - $front[1] * $backAligned,
                $anchor['rotation'],
                true,
            ];
        }
    }

    /**
     * Inside the walls, clear of other furniture, and (unless it belongs
     * with a piece) out of the walkway in front of wall furniture.
     *
     * @param  array{category: string, length: float, width: float, spot: ?string}  $piece
     */
    private function fits(float $x, float $z, int $rotation, array $piece, bool $isCompanion): bool
    {
        [$halfX, $halfZ] = $this->halfExtents($piece['length'], $piece['width'], $rotation);
        $box = ['x' => $x, 'z' => $z, 'half_x' => $halfX, 'half_z' => $halfZ];

        if (abs($x) + $halfX > $this->halfLength + self::TOUCHING || abs($z) + $halfZ > $this->halfWidth + self::TOUCHING) {
            return false;
        }

        $isRug = $piece['category'] === 'rug';
        $walkway = ! $isCompanion ? $this->walkway($x, $z, $rotation, $piece['length'], $piece['width'], $piece['category']) : null;

        foreach ($this->placed as $other) {
            if ($other['clear_below'] !== null) {
                if (! $isRug && ($piece['height'] ?? INF) > $other['clear_below'] && $this->overlaps($box, $other)) {
                    return false;
                }

                continue;
            }

            $otherIsRug = $other['category'] === 'rug';

            if ($isRug === $otherIsRug && $this->overlaps($box, $other)) {
                return false;
            }

            if ($isRug || $otherIsRug) {
                continue;
            }

            if (! $isCompanion && $other['keep_clear'] !== null && $this->overlaps($box, $other['keep_clear'])) {
                return false;
            }

            if ($walkway !== null && $this->overlaps($walkway, $other)) {
                return false;
            }
        }

        return true;
    }

    private function remember(float $x, float $z, int $rotation, float $length, float $width, string $category, bool $withWalkway, ?float $clearBelow = null): void
    {
        [$halfX, $halfZ] = $this->halfExtents($length, $width, $rotation);

        $this->placed[] = [
            'x' => $x,
            'z' => $z,
            'half_x' => $halfX,
            'half_z' => $halfZ,
            'rotation' => (($rotation % 360) + 360) % 360,
            'length' => $length,
            'width' => $width,
            'category' => $category,
            'keep_clear' => $withWalkway ? $this->walkway($x, $z, $rotation, $length, $width, $category) : null,
            'clear_below' => $clearBelow,
        ];
    }

    /**
     * The strip of floor in front of a wall piece that must stay free.
     *
     * @return array{x: float, z: float, half_x: float, half_z: float}|null
     */
    private function walkway(float $x, float $z, int $rotation, float $length, float $width, string $category): ?array
    {
        if (! in_array($category, self::WALL_CATEGORIES, true)) {
            return null;
        }

        $angle = deg2rad($rotation);
        $distance = $width / 2 + self::WALKWAY / 2;
        [$halfX, $halfZ] = $this->halfExtents($length, self::WALKWAY, $rotation);

        return [
            'x' => $x + sin($angle) * $distance,
            'z' => $z + cos($angle) * $distance,
            'half_x' => $halfX,
            'half_z' => $halfZ,
        ];
    }

    /**
     * Centre and rotation of a piece flush against a wall, facing into the room.
     *
     * @return array{0: float, 1: float, 2: int}
     */
    private function onWall(string $wall, float $along, float $depth): array
    {
        return match ($wall) {
            'back' => [$along, -$this->halfWidth + $depth / 2, 0],
            'front' => [$along, $this->halfWidth - $depth / 2, 180],
            'left' => [-$this->halfLength + $depth / 2, $along, 90],
            default => [$this->halfLength - $depth / 2, $along, 270],
        };
    }

    /**
     * Positions along a wall from its middle outwards.
     *
     * @return list<float>
     */
    private function alongWall(string $wall, float $length): array
    {
        $room = $this->halfWall($wall) - $length / 2;

        return $room < -self::TOUCHING ? [] : $this->steps(max(0, $room), self::STEP);
    }

    /**
     * 0, then ±step, ±2·step … up to ±limit (the limit itself included).
     *
     * @return list<float>
     */
    private function steps(float $limit, float $step): array
    {
        if ($limit < 0) {
            return [];
        }

        $values = [0.0];

        for ($offset = $step; $offset < $limit; $offset += $step) {
            array_push($values, $offset, -$offset);
        }

        if ($limit > 0) {
            array_push($values, $limit, -$limit);
        }

        return $values;
    }

    private function halfWall(string $wall): float
    {
        return in_array($wall, ['back', 'front'], true) ? $this->halfLength : $this->halfWidth;
    }

    /**
     * Longest walls first, so big pieces get the most room.
     *
     * @return list<string>
     */
    private function wallsByLength(): array
    {
        return $this->halfLength >= $this->halfWidth
            ? ['back', 'front', 'left', 'right']
            : ['left', 'right', 'back', 'front'];
    }

    /**
     * Half the floor area a piece covers along x and z once turned.
     *
     * @return array{0: float, 1: float}
     */
    private function halfExtents(float $length, float $width, float $rotation): array
    {
        $angle = deg2rad($rotation);
        $cos = abs(cos($angle));
        $sin = abs(sin($angle));

        return [
            ($length * $cos + $width * $sin) / 2,
            ($length * $sin + $width * $cos) / 2,
        ];
    }

    /**
     * @param  array{x: float, z: float, half_x: float, half_z: float}  $a
     * @param  array{x: float, z: float, half_x: float, half_z: float}  $b
     */
    private function overlaps(array $a, array $b): bool
    {
        return abs($a['x'] - $b['x']) < $a['half_x'] + $b['half_x'] - self::TOUCHING
            && abs($a['z'] - $b['z']) < $a['half_z'] + $b['half_z'] - self::TOUCHING;
    }
}
