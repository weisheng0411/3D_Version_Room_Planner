<?php

namespace App\Services;

/**
 * Turns "this sofa against the left wall, that table in front of it" into
 * exact positions. Pieces go flush against walls facing into the room,
 * companions go in front of or beside their anchor, nothing overlaps, and
 * the floor in front of beds, sofas, desks and storage stays walkable.
 * Separate pieces keep a little space between them, free-standing pieces
 * keep a walkway all round, big pieces spread over different walls, and a
 * room is never filled beyond about half its floor.
 *
 * On top of the AI's rough spots it follows how interior designers set out
 * a room: a bed against a wall without a window, centred, with lamps at its
 * sides and a rug under its foot; a desk under a window; a sofa with its
 * coffee table, rug and an armchair turned towards it; and a chair with no
 * desk or table becomes a reading corner, angled into the room with a lamp.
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

    /** Space kept between pieces that do not belong together. */
    private const GAP = 0.1;

    /** Free floor kept all round a free-standing piece, such as a dining table. */
    private const CENTRE_CLEARANCE = 0.6;

    /** The most of the floor that furniture (not rugs) may cover. */
    private const MAX_FLOOR_SHARE = 0.55;

    /** Parts of the room passed in as if they were furniture. */
    private const ROOM_PARTS = ['doorway', 'window', 'no_floor'];

    private const STEP = 0.05;

    /** Ignore contact closer than 5 mm, matching the editor's fit check. */
    private const TOUCHING = 0.005;

    private float $halfLength;

    private float $halfWidth;

    /** @var list<array{x: float, z: float, half_x: float, half_z: float, rotation: int, length: float, width: float, category: string, wall: ?string, role: ?string, keep_clear: ?array{x: float, z: float, half_x: float, half_z: float}, clear_below: ?float}> */
    private array $placed = [];

    /** Floor covered by furniture so far, in square metres. */
    private float $coveredFloor = 0.0;

    /** @var array<string, true> Categories in the room or the plan, so companions know what they can go with. */
    private array $available = [];

    /** How far a rug reaches past the foot of a bed, in metres. */
    private const RUG_PAST_BED = 0.5;

    /** Order companions are placed in: seats before tables, lamps and rugs last, so each finds its anchor. */
    private const COMPANION_ORDER = ['chair' => 1, 'table' => 2, 'storage' => 3, 'decor' => 3, 'lighting' => 4, 'rug' => 5];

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
        $this->coveredFloor = 0.0;
        $this->available = collect([...$existing, ...$pieces])
            ->pluck('category')
            ->reject(fn (string $category) => in_array($category, self::ROOM_PARTS, true))
            ->mapWithKeys(fn (string $category) => [$category => true])
            ->all();

        foreach ($existing as $piece) {
            $this->remember($piece['x'], $piece['z'], (int) round($piece['rotation']), $piece['length'], $piece['width'], $piece['category'], withWalkway: false, clearBelow: $piece['clear_below'] ?? null);
        }

        $order = collect($pieces)
            ->sortBy(fn (array $piece) => str_starts_with($this->spotsToTry($piece)[0], 'with_') ? (self::COMPANION_ORDER[$piece['category']] ?? 3) : 0)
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
        $area = $piece['length'] * $piece['width'];

        if ($piece['category'] !== 'rug' && $this->coveredFloor + $area > self::MAX_FLOOR_SHARE * 4 * $this->halfLength * $this->halfWidth) {
            return null;
        }

        foreach ($this->spotsToTry($piece) as $spot) {
            $clearance = $spot === 'centre' ? self::CENTRE_CLEARANCE : self::GAP;

            foreach ($this->candidates($spot, $piece) as [$x, $z, $rotation, $isCompanion]) {
                if ($this->fits($x, $z, $rotation, $piece, $isCompanion, $isCompanion ? 0.0 : $clearance)) {
                    $this->remember($x, $z, $rotation, $piece['length'], $piece['width'], $piece['category'], withWalkway: ! $isCompanion, role: $spot === 'reading_corner' ? 'reading' : null);

                    return ['x' => round($x, 3), 'z' => round($z, 3), 'rotation' => $rotation];
                }
            }
        }

        return null;
    }

    /**
     * Where a designer would put the piece first, then the AI's spot, then
     * sensible fallbacks. A companion spot the AI chose comes first when its
     * anchor is in the room; companion spots without an anchor are skipped.
     *
     * @param  array{category: string, length: float, width: float, height?: float, spot: ?string}  $piece
     * @return list<string>
     */
    private function spotsToTry(array $piece): array
    {
        $aiSpot = $this->spotFor($piece);
        $aiChoseCompanion = str_starts_with($aiSpot, 'with_') && $this->has(substr($aiSpot, 5));

        $designed = match ($piece['category']) {
            'chair' => ['with_desk', 'with_table', 'with_sofa', 'reading_corner'],
            'lighting' => ['with_bed', 'with_sofa', 'with_chair', 'with_desk'],
            'rug' => ['with_sofa', 'with_bed', 'with_table', 'centre'],
            // A low table by a sofa is a coffee table; a dining table stays where the AI put it.
            'table' => ($piece['height'] ?? 0.45) <= 0.55 ? ['with_sofa'] : [],
            default => [],
        };

        $fallbacks = match ($piece['category']) {
            'bed', 'sofa', 'desk', 'storage' => ['any_wall', 'corner', 'centre'],
            'chair' => ['with_desk', 'with_table', 'with_sofa', 'corner', 'any_wall', 'centre'],
            'table' => ['with_sofa', 'centre', 'any_wall'],
            'rug' => ['with_sofa', 'with_bed', 'with_table', 'centre'],
            'lighting' => ['with_sofa', 'with_bed', 'with_desk', 'corner', 'any_wall'],
            default => ['corner', 'any_wall', 'centre'],
        };

        $spots = array_values(array_unique([
            ...($aiChoseCompanion ? [$aiSpot] : []),
            ...$designed,
            $aiSpot,
            ...$fallbacks,
        ]));

        return array_values(array_filter(
            $spots,
            fn (string $spot) => ! str_starts_with($spot, 'with_') || $this->has(substr($spot, 5)),
        )) ?: ['corner'];
    }

    private function has(string $category): bool
    {
        return isset($this->available[$category]);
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
            $spot === 'reading_corner' => $this->readingCornerCandidates($piece),
            $spot === 'centre' => $this->centreCandidates($piece),
            default => $this->companionCandidates(substr($spot, 5), $piece),
        };
    }

    /**
     * Flush against a wall, facing into the room, as central as there is
     * room for. On any wall, big pieces go to the wall with the fewest big
     * pieces so far, so a bed and a wardrobe do not crowd one wall.
     *
     * @param  array{category: string, length: float, width: float, spot: ?string}  $piece
     * @return iterable<array{0: float, 1: float, 2: int, 3: bool}>
     */
    private function wallCandidates(string $spot, array $piece): iterable
    {
        $walls = $this->wallsByLength();

        if ($spot !== 'any_wall') {
            $walls = [substr($spot, 0, -5)];
        } elseif (in_array($piece['category'], self::WALL_CATEGORIES, true)) {
            $bigPieces = collect($this->placed)
                ->filter(fn (array $placed) => in_array($placed['category'], self::WALL_CATEGORIES, true))
                ->countBy('wall');
            $windowWalls = collect($this->placed)->where('category', 'window')->pluck('wall')->unique()->all();
            // A desk wants daylight; a bed, sofa or wardrobe wants a solid wall.
            $wantsWindow = $piece['category'] === 'desk';
            $windowScore = fn (string $wall) => in_array($wall, $windowWalls, true) === $wantsWindow ? 0 : 1;
            $order = array_flip($walls);
            usort($walls, fn (string $a, string $b) => [$bigPieces->get($a, 0), $windowScore($a), $order[$a]] <=> [$bigPieces->get($b, 0), $windowScore($b), $order[$b]]);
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
     * A chair with nothing to sit at: in a corner, turned 45° to face into
     * the room, so it reads as a reading corner rather than a stray chair.
     *
     * @param  array{category: string, length: float, width: float, spot: ?string}  $piece
     * @return iterable<array{0: float, 1: float, 2: int, 3: bool}>
     */
    private function readingCornerCandidates(array $piece): iterable
    {
        [$halfX, $halfZ] = $this->halfExtents($piece['length'], $piece['width'], 45);
        $x = $this->halfLength - $halfX - self::GAP;
        $z = $this->halfWidth - $halfZ - self::GAP;

        if ($x < 0 || $z < 0) {
            return;
        }

        // Each corner, with the turn that faces the middle of the room.
        foreach ([[-1, -1, 45], [1, -1, 315], [-1, 1, 135], [1, 1, 225]] as [$alongX, $alongZ, $rotation]) {
            yield [$alongX * $x, $alongZ * $z, $rotation, false];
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
        $anchor = collect($this->placed)->last(fn (array $placed) => $placed['category'] === $anchorCategory
            && ($anchorCategory !== 'chair' || $placed['role'] === 'reading'));

        if ($anchor === null) {
            return;
        }

        $angle = deg2rad($anchor['rotation']);
        $front = [round(sin($angle), 6), round(cos($angle), 6)];
        $side = [round(cos($angle), 6), round(-sin($angle), 6)];

        if ($piece['category'] === 'rug') {
            yield from $this->rugCandidates($anchorCategory, $anchor, $front, $piece);

            return;
        }

        if ($anchor['role'] === 'reading') {
            yield from $this->readingLampCandidates($anchor, $piece);

            return;
        }

        if ($piece['category'] === 'chair' && $anchorCategory === 'sofa') {
            yield from $this->armchairCandidates($anchor, $front, $side, $piece);

            return;
        }

        $inFront = match ($piece['category']) {
            'chair' => in_array($anchorCategory, ['desk', 'table'], true) ? 0.05 : null,
            'table' => in_array($anchorCategory, ['sofa', 'bed'], true) ? 0.4 : null,
            default => null,
        };

        if ($inFront !== null) {
            $distance = $anchor['width'] / 2 + $inFront + $piece['width'] / 2;
            // A table has chairs on both long sides, facing each other; a desk only in front.
            $sides = $piece['category'] === 'chair' && $anchorCategory === 'table' ? [1, -1] : [1];

            foreach ($this->steps(max(0, $anchor['length'] / 2 - $piece['length'] / 2), self::STEP) as $shift) {
                foreach ($sides as $facing) {
                    $rotation = $piece['category'] === 'chair'
                        ? ($anchor['rotation'] + ($facing === 1 ? 180 : 0)) % 360
                        : $anchor['rotation'];

                    yield [
                        $anchor['x'] + $front[0] * $distance * $facing + $side[0] * $shift,
                        $anchor['z'] + $front[1] * $distance * $facing + $side[1] * $shift,
                        $rotation,
                        true,
                    ];
                }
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
     * A rug under the front of a sofa, under the foot of a bed reaching past
     * it, or centred under a table.
     *
     * @param  array{x: float, z: float, rotation: int, length: float, width: float}  $anchor
     * @param  array{0: float, 1: float}  $front
     * @param  array{category: string, length: float, width: float, spot: ?string}  $piece
     * @return iterable<array{0: float, 1: float, 2: int, 3: bool}>
     */
    private function rugCandidates(string $anchorCategory, array $anchor, array $front, array $piece): iterable
    {
        $distances = match ($anchorCategory) {
            // From reaching well past the foot of the bed back to just past it.
            'bed' => array_map(fn (float $past) => $anchor['width'] / 2 + $past - $piece['width'] / 2, [self::RUG_PAST_BED, 0.4, 0.3, 0.2, 0.1, 0.0]),
            // Under the front legs: 20 cm of the rug under the sofa.
            'sofa' => [$anchor['width'] / 2 + $piece['width'] / 2 - 0.2, $anchor['width'] / 2 + $piece['width'] / 2],
            default => [0.0],
        };

        foreach ($distances as $distance) {
            yield [$anchor['x'] + $front[0] * $distance, $anchor['z'] + $front[1] * $distance, $anchor['rotation'], true];
        }
    }

    /**
     * A lamp next to a reading chair, against one of the two walls of its
     * corner, so the light falls over the chair.
     *
     * @param  array{x: float, z: float, half_x: float, half_z: float}  $anchor
     * @param  array{category: string, length: float, width: float, spot: ?string}  $piece
     * @return iterable<array{0: float, 1: float, 2: int, 3: bool}>
     */
    private function readingLampCandidates(array $anchor, array $piece): iterable
    {
        $signX = $anchor['x'] < 0 ? -1 : 1;
        $signZ = $anchor['z'] < 0 ? -1 : 1;
        $wallX = $signX * ($this->halfLength - $piece['length'] / 2);
        $wallZ = $signZ * ($this->halfWidth - $piece['width'] / 2);

        // Along the wall the chair's corner shares with the x axis, then the z axis.
        yield [$anchor['x'] - $signX * ($anchor['half_x'] + self::BESIDE_GAP + $piece['length'] / 2), $wallZ, 0, true];
        yield [$wallX, $anchor['z'] - $signZ * ($anchor['half_z'] + self::BESIDE_GAP + $piece['width'] / 2), 0, true];
    }

    /**
     * An armchair beside the seating area, turned to face across it, so the
     * sofa and the chair can talk over the coffee table.
     *
     * @param  array{x: float, z: float, rotation: int, length: float, width: float}  $anchor
     * @param  array{0: float, 1: float}  $front
     * @param  array{0: float, 1: float}  $side
     * @param  array{category: string, length: float, width: float, spot: ?string}  $piece
     * @return iterable<array{0: float, 1: float, 2: int, 3: bool}>
     */
    private function armchairCandidates(array $anchor, array $front, array $side, array $piece): iterable
    {
        $forward = $anchor['width'] / 2 + 0.4 + $piece['width'] / 2;
        $sideways = $anchor['length'] / 2 + 0.15 + $piece['width'] / 2;

        foreach ([1, -1] as $direction) {
            yield [
                $anchor['x'] + $front[0] * $forward + $side[0] * $sideways * $direction,
                $anchor['z'] + $front[1] * $forward + $side[1] * $sideways * $direction,
                ($anchor['rotation'] + ($direction === 1 ? 270 : 90)) % 360,
                true,
            ];
        }
    }

    /**
     * Inside the walls, clear of other furniture by $clearance, and (unless
     * it belongs with a piece) out of the walkway in front of wall furniture.
     *
     * @param  array{category: string, length: float, width: float, spot: ?string}  $piece
     */
    private function fits(float $x, float $z, int $rotation, array $piece, bool $isCompanion, float $clearance): bool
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

            if ($isRug && $otherIsRug && $this->overlaps($box, $other)) {
                return false;
            }

            if ($isRug || $otherIsRug) {
                continue;
            }

            $spacing = in_array($other['category'], self::ROOM_PARTS, true) ? 0.0 : $clearance;

            if ($this->overlaps($box, $other, $spacing)) {
                return false;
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

    private function remember(float $x, float $z, int $rotation, float $length, float $width, string $category, bool $withWalkway, ?float $clearBelow = null, ?string $role = null): void
    {
        [$halfX, $halfZ] = $this->halfExtents($length, $width, $rotation);

        if ($category !== 'rug' && ! in_array($category, self::ROOM_PARTS, true)) {
            $this->coveredFloor += $length * $width;
        }

        $this->placed[] = [
            'x' => $x,
            'z' => $z,
            'half_x' => $halfX,
            'half_z' => $halfZ,
            'rotation' => (($rotation % 360) + 360) % 360,
            'length' => $length,
            'width' => $width,
            'category' => $category,
            'wall' => $this->wallOf($x, $z, $halfX, $halfZ),
            'keep_clear' => $withWalkway ? $this->walkway($x, $z, $rotation, $length, $width, $category) : null,
            'clear_below' => $clearBelow,
            'role' => $role,
        ];
    }

    /**
     * The wall a piece stands flush against, if any.
     */
    private function wallOf(float $x, float $z, float $halfX, float $halfZ): ?string
    {
        return match (true) {
            abs($z - $halfZ + $this->halfWidth) < self::STEP => 'back',
            abs($z + $halfZ - $this->halfWidth) < self::STEP => 'front',
            abs($x - $halfX + $this->halfLength) < self::STEP => 'left',
            abs($x + $halfX - $this->halfLength) < self::STEP => 'right',
            default => null,
        };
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
     * Whether two boxes overlap, or come closer than $spacing.
     *
     * @param  array{x: float, z: float, half_x: float, half_z: float}  $a
     * @param  array{x: float, z: float, half_x: float, half_z: float}  $b
     */
    private function overlaps(array $a, array $b, float $spacing = 0.0): bool
    {
        return abs($a['x'] - $b['x']) < $a['half_x'] + $b['half_x'] + $spacing - self::TOUCHING
            && abs($a['z'] - $b['z']) < $a['half_z'] + $b['half_z'] + $spacing - self::TOUCHING;
    }
}
