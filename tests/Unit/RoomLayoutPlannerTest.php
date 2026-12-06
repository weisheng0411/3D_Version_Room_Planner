<?php

namespace Tests\Unit;

use App\Services\RoomLayoutPlanner;
use PHPUnit\Framework\TestCase;

class RoomLayoutPlannerTest extends TestCase
{
    private const ROOM = ['length' => 4.0, 'width' => 3.0];

    public function test_wall_pieces_stand_flush_against_their_wall_facing_into_the_room(): void
    {
        $positions = (new RoomLayoutPlanner)->place(self::ROOM, [], [
            $this->piece('sofa', 2.0, 0.9, 'left_wall'),
            $this->piece('bed', 2.0, 1.6, 'back_wall'),
            $this->piece('storage', 1.0, 0.5, 'front_wall'),
        ]);

        $this->assertSame(['x' => -1.55, 'z' => 0.0, 'rotation' => 90], $positions[0]);
        $this->assertSame(-0.7, $positions[1]['z']);
        $this->assertSame(0, $positions[1]['rotation']);
        $this->assertSame(1.25, $positions[2]['z']);
        $this->assertSame(180, $positions[2]['rotation']);
    }

    public function test_companions_go_in_front_of_or_beside_their_piece(): void
    {
        $positions = (new RoomLayoutPlanner)->place(self::ROOM, [], [
            $this->piece('chair', 0.5, 0.5, 'with_desk'),
            $this->piece('desk', 1.2, 0.6, 'back_wall'),
            $this->piece('table', 1.0, 0.5, 'with_sofa'),
            $this->piece('sofa', 2.0, 0.9, 'front_wall'),
            $this->piece('lighting', 0.4, 0.4, 'with_sofa'),
        ]);

        [$chair, $desk, $table, $sofa, $lamp] = $positions;

        $this->assertSame(['x' => $desk['x'], 'z' => round(-1.5 + 0.6 + 0.05 + 0.25, 3), 'rotation' => 180], $chair, 'The chair faces the desk from in front.');
        $this->assertSame(['x' => $sofa['x'], 'z' => round(1.5 - 0.9 - 0.4 - 0.25, 3), 'rotation' => 180], $table, 'The coffee table stands 40 cm in front of the sofa.');
        $this->assertEqualsWithDelta(1.0 + 0.05 + 0.2, abs($lamp['x'] - $sofa['x']), 0.001, 'The lamp stands beside the sofa.');
        $this->assertSame(1.3, $lamp['z'], 'The lamp lines up with the back of the sofa.');
    }

    public function test_nothing_stands_where_the_room_has_no_floor(): void
    {
        $missingBackLeft = ['x' => -1.0, 'z' => -0.75, 'rotation' => 0.0, 'length' => 2.0, 'width' => 1.5, 'category' => 'no_floor'];

        $positions = (new RoomLayoutPlanner)->place(self::ROOM, [$missingBackLeft], [
            $this->piece('storage', 1.0, 0.5, 'back_wall'),
            $this->piece('storage', 1.0, 0.5, 'back_wall'),
        ]);

        foreach ($positions as $position) {
            $this->assertNotNull($position);
            $this->assertFalse($position['x'] < 0 && $position['z'] < 0, 'A piece stands in the missing corner.');
        }
    }

    public function test_nothing_overlaps_furniture_already_in_the_room_or_each_other(): void
    {
        $existing = [['x' => 0.0, 'z' => 0.0, 'rotation' => 0.0, 'length' => 1.0, 'width' => 1.0, 'category' => 'table']];
        $pieces = [
            $this->piece('bed', 2.0, 1.6, 'back_wall'),
            $this->piece('storage', 1.0, 0.5, 'back_wall'),
            $this->piece('desk', 1.2, 0.6, 'any_wall'),
            $this->piece('chair', 0.5, 0.5, 'with_desk'),
            $this->piece('chair', 0.5, 0.5, 'with_desk'),
            $this->piece('decor', 0.3, 0.3, 'corner'),
            $this->piece('rug', 2.0, 1.4, 'centre'),
        ];

        $positions = (new RoomLayoutPlanner)->place(self::ROOM, $existing, $pieces);

        $boxes = [['category' => 'table', 'x' => 0.0, 'z' => 0.0, 'half_x' => 0.5, 'half_z' => 0.5]];

        foreach ($positions as $key => $position) {
            if ($position === null) {
                continue;
            }

            $turned = $position['rotation'] % 180 !== 0;
            $boxes[] = [
                'category' => $pieces[$key]['category'],
                'x' => $position['x'],
                'z' => $position['z'],
                'half_x' => ($turned ? $pieces[$key]['width'] : $pieces[$key]['length']) / 2,
                'half_z' => ($turned ? $pieces[$key]['length'] : $pieces[$key]['width']) / 2,
            ];
        }

        $this->assertGreaterThanOrEqual(6, count($boxes) - 1, 'Most pieces find a place.');

        foreach ($boxes as $index => $box) {
            $this->assertLessThanOrEqual(2.0 + 0.005, abs($box['x']) + $box['half_x'], 'Inside the walls.');
            $this->assertLessThanOrEqual(1.5 + 0.005, abs($box['z']) + $box['half_z'], 'Inside the walls.');

            foreach (array_slice($boxes, $index + 1) as $other) {
                if (($box['category'] === 'rug') !== ($other['category'] === 'rug')) {
                    continue;
                }

                $this->assertFalse(
                    abs($box['x'] - $other['x']) < $box['half_x'] + $other['half_x'] - 0.005
                        && abs($box['z'] - $other['z']) < $box['half_z'] + $other['half_z'] - 0.005,
                    "{$box['category']} overlaps {$other['category']}.",
                );
            }
        }
    }

    public function test_the_floor_in_front_of_a_bed_stays_free(): void
    {
        $positions = (new RoomLayoutPlanner)->place(self::ROOM, [], [
            $this->piece('bed', 2.0, 1.6, 'back_wall'),
            $this->piece('storage', 1.0, 0.5, 'centre'),
        ]);

        $storage = $positions[1];
        $inFrontOfBed = abs($storage['x']) < 1.0 + 0.5 && -1.5 + 1.6 + 0.6 > $storage['z'] - 0.25;

        $this->assertFalse($inFrontOfBed);
    }

    public function test_only_pieces_lower_than_a_window_sill_stand_in_front_of_it(): void
    {
        $window = ['x' => 0.0, 'z' => -1.25, 'rotation' => 0.0, 'length' => 1.3, 'width' => 0.5, 'category' => 'window', 'clear_below' => 0.9];

        $positions = (new RoomLayoutPlanner)->place(self::ROOM, [$window], [
            ['category' => 'storage', 'length' => 1.0, 'width' => 0.5, 'height' => 2.0, 'spot' => 'back_wall'],
            ['category' => 'desk', 'length' => 1.2, 'width' => 0.6, 'height' => 0.75, 'spot' => 'back_wall'],
        ]);

        [$wardrobe, $desk] = $positions;

        $this->assertGreaterThanOrEqual(0.65 + 0.5, abs($wardrobe['x']), 'The wardrobe moves along the wall, clear of the window.');
        $this->assertSame(-1.5 + 0.3, $desk['z']);
        $this->assertLessThan(0.65 + 0.6, abs($desk['x']), 'The low desk may stand under the window.');
    }

    public function test_big_pieces_on_any_wall_spread_over_different_walls(): void
    {
        $positions = (new RoomLayoutPlanner)->place(self::ROOM, [], [
            $this->piece('bed', 2.0, 1.6, 'any_wall'),
            $this->piece('storage', 1.0, 0.5, 'any_wall'),
        ]);

        [$bed, $wardrobe] = $positions;

        $this->assertSame(-0.7, $bed['z'], 'The bed takes the first long wall.');
        $this->assertSame(1.25, $wardrobe['z'], 'The wardrobe goes to the opposite wall, not beside the bed.');
        $this->assertSame(180, $wardrobe['rotation']);
    }

    public function test_separate_pieces_on_one_wall_keep_a_gap(): void
    {
        $positions = (new RoomLayoutPlanner)->place(self::ROOM, [], [
            $this->piece('desk', 1.2, 0.6, 'back_wall'),
            $this->piece('storage', 1.0, 0.5, 'back_wall'),
        ]);

        [$desk, $storage] = $positions;

        $this->assertGreaterThanOrEqual(0.6 + 0.5 + 0.1 - 0.001, abs($desk['x'] - $storage['x']));
    }

    public function test_chairs_at_a_table_sit_on_both_sides_facing_it(): void
    {
        $positions = (new RoomLayoutPlanner)->place(self::ROOM, [], [
            $this->piece('table', 1.2, 0.8, 'centre'),
            $this->piece('chair', 0.45, 0.45, 'with_table'),
            $this->piece('chair', 0.45, 0.45, 'with_table'),
        ]);

        [$table, $first, $second] = $positions;

        $this->assertSame(['x' => 0.0, 'z' => 0.0, 'rotation' => 0], $table);
        $this->assertSame(['x' => 0.0, 'z' => 0.675, 'rotation' => 180], $first);
        $this->assertSame(['x' => 0.0, 'z' => -0.675, 'rotation' => 0], $second);
    }

    public function test_a_free_standing_piece_keeps_a_walkway_all_round(): void
    {
        $existing = [['x' => 0.0, 'z' => -1.2, 'rotation' => 0.0, 'length' => 1.0, 'width' => 0.6, 'category' => 'decor']];

        $positions = (new RoomLayoutPlanner)->place(self::ROOM, $existing, [
            $this->piece('table', 1.0, 0.8, 'centre'),
        ]);

        $this->assertGreaterThanOrEqual(-1.2 + 0.3 + 0.6 + 0.4 - 0.001, $positions[0]['z'], 'At least 60 cm from the piece by the wall.');
    }

    public function test_the_room_is_not_filled_beyond_about_half_its_floor(): void
    {
        $existing = [['x' => 0.0, 'z' => 0.0, 'rotation' => 0.0, 'length' => 2.5, 'width' => 2.5, 'category' => 'table']];

        $positions = (new RoomLayoutPlanner)->place(self::ROOM, $existing, [
            $this->piece('storage', 0.6, 0.6, 'corner'),
            $this->piece('decor', 0.3, 0.3, 'corner'),
            $this->piece('rug', 1.0, 0.6, 'corner'),
        ]);

        $this->assertNull($positions[0], '6.25 + 0.36 m² would cover more than 55% of 12 m².');
        $this->assertNotNull($positions[1], 'A small piece still fits under the limit.');
        $this->assertNotNull($positions[2], 'Rugs do not count, they lie under furniture.');
    }

    public function test_a_chair_with_nothing_to_sit_at_becomes_a_reading_corner_with_its_lamp(): void
    {
        $positions = (new RoomLayoutPlanner)->place(self::ROOM, [], [
            $this->piece('lighting', 0.4, 0.4, 'corner'),
            $this->piece('chair', 0.7, 0.7, 'corner'),
        ]);

        [$lamp, $chair] = $positions;

        $this->assertSame(45, $chair['rotation'], 'Turned to face into the room.');
        $this->assertLessThan(0, $chair['x']);
        $this->assertLessThan(0, $chair['z']);
        $this->assertLessThan(1.0, sqrt(($lamp['x'] - $chair['x']) ** 2 + ($lamp['z'] - $chair['z']) ** 2), 'The lamp stands by the chair, not in another corner.');
    }

    public function test_a_lamp_goes_beside_the_bed_and_a_rug_under_its_foot(): void
    {
        $positions = (new RoomLayoutPlanner)->place(self::ROOM, [], [
            $this->piece('bed', 1.6, 2.0, 'back_wall'),
            $this->piece('lighting', 0.4, 0.4, 'corner'),
            $this->piece('rug', 2.4, 1.6, 'centre'),
        ]);

        [$bed, $lamp, $rug] = $positions;

        $this->assertEqualsWithDelta(0.8 + 0.05 + 0.2, abs($lamp['x'] - $bed['x']), 0.001, 'The lamp stands beside the bed.');
        $this->assertSame(-1.5 + 0.2, $lamp['z'], 'Lined up with the headboard.');
        $this->assertSame($bed['x'], $rug['x']);
        $this->assertEqualsWithDelta($bed['z'] + 1.0 + 0.5 - 0.8, $rug['z'], 0.001, 'The rug reaches 50 cm past the foot of the bed.');
    }

    public function test_an_armchair_faces_across_the_seating_area(): void
    {
        $positions = (new RoomLayoutPlanner)->place(['length' => 5.0, 'width' => 4.0], [], [
            $this->piece('sofa', 2.0, 0.9, 'back_wall'),
            $this->piece('chair', 0.7, 0.7, 'with_sofa'),
        ]);

        [$sofa, $armchair] = $positions;

        $this->assertSame(['x' => round(1.0 + 0.15 + 0.35, 3), 'z' => round(-2.0 + 0.9 + 0.4 + 0.35, 3), 'rotation' => 270], $armchair);
        $this->assertSame(0.0, $sofa['x']);
    }

    public function test_a_bed_avoids_the_window_wall_and_a_desk_takes_it(): void
    {
        $window = ['x' => 0.0, 'z' => -1.25, 'rotation' => 0.0, 'length' => 1.3, 'width' => 0.5, 'category' => 'window', 'clear_below' => 0.9];

        $positions = (new RoomLayoutPlanner)->place(self::ROOM, [$window], [
            ['category' => 'bed', 'length' => 1.6, 'width' => 2.0, 'height' => 0.5, 'spot' => 'any_wall'],
            ['category' => 'desk', 'length' => 1.2, 'width' => 0.6, 'height' => 0.75, 'spot' => 'any_wall'],
        ]);

        [$bed, $desk] = $positions;

        $this->assertSame(180, $bed['rotation'], 'The bed goes to the wall opposite the window.');
        $this->assertSame(0, $desk['rotation']);
        $this->assertSame(-1.5 + 0.3, $desk['z'], 'The desk sits under the window for daylight.');
    }

    public function test_a_piece_with_no_free_space_is_left_out(): void
    {
        $positions = (new RoomLayoutPlanner)->place(self::ROOM, [], [
            $this->piece('bed', 2.0, 1.6, 'back_wall'),
            $this->piece('sofa', 5.0, 0.9, 'any_wall'),
        ]);

        $this->assertNotNull($positions[0]);
        $this->assertNull($positions[1]);
    }

    /**
     * @return array{category: string, length: float, width: float, spot: ?string}
     */
    private function piece(string $category, float $length, float $width, ?string $spot): array
    {
        return ['category' => $category, 'length' => $length, 'width' => $width, 'spot' => $spot];
    }
}
