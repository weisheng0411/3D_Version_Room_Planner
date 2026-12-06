<?php

namespace Tests\Unit;

use App\Support\FloorPlan;
use PHPUnit\Framework\TestCase;

class FloorPlanTest extends TestCase
{
    public function test_a_plan_with_no_gaps_or_no_floor_is_a_plain_rectangle(): void
    {
        $this->assertNull(FloorPlan::normalise(['rows' => ['####', '####']], 2.0, 1.0));
        $this->assertNull(FloorPlan::normalise(['rows' => ['....', '....']], 2.0, 1.0));
        $this->assertNull(FloorPlan::normalise('not a plan', 2.0, 1.0));
    }

    public function test_a_plan_is_fitted_to_the_room_size(): void
    {
        $plan = FloorPlan::normalise(['rows' => ['..######', '..', 'x#']], 2.2, 1.4);

        $this->assertSame(['cell' => 0.5, 'rows' => ['..###', '..###', '#####']], $plan);
    }

    public function test_every_floor_square_must_join_up(): void
    {
        $this->assertTrue(FloorPlan::isConnected(['..##', '####']));
        $this->assertFalse(FloorPlan::isConnected(['#..#', '#..#']));
        $this->assertFalse(FloorPlan::isConnected(['....']));
    }

    public function test_an_l_shape_cuts_out_the_named_corner(): void
    {
        $this->assertSame(
            ['###..', '###..', '#####'],
            FloorPlan::withCutCorner(2.5, 1.5, 'back_right', 1.0, 1.0)['rows'],
        );
        $this->assertSame(
            ['####', '.###'],
            FloorPlan::withCutCorner(2.0, 1.0, 'front_left', 0.1, 3.0)['rows'],
            'The cut is at least one square and leaves floor on every side.',
        );
        $this->assertNull(FloorPlan::withCutCorner(2.0, 1.0, 'middle', 1.0, 0.5));
    }

    public function test_missing_floor_becomes_merged_rectangles_in_metres(): void
    {
        $zones = FloorPlan::blockedZones(['rows' => ['..###', '..###', '#####']], 2.4, 1.5);

        $this->assertSame([['min_x' => -1.2, 'max_x' => -0.2, 'min_z' => -0.75, 'max_z' => 0.25]], $zones);
        $this->assertSame([], FloorPlan::blockedZones(null, 2.4, 1.5));
    }
}
