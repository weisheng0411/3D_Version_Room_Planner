<?php

namespace App\Support;

/**
 * A room's shape as a grid of half-metre floor squares laid over its
 * length × width, so rooms can be L-shaped, T-shaped and so on. Each row is
 * a string with '#' for floor and '.' for no floor. Row 0 is the back wall
 * (z = -width/2) and column 0 the left wall (x = -length/2); the last row
 * and column are cut short when the room is not a whole number of squares.
 *
 * A plan that is all floor is stored as null: a plain rectangle.
 */
class FloorPlan
{
    /** The side of one square, in metres. */
    public const float CELL = 0.5;

    public const string FLOOR = '#';

    public const string EMPTY = '.';

    /** The four corners a cut-out can take, named from the camera's view. */
    public const array CORNERS = ['back_left', 'back_right', 'front_left', 'front_right'];

    /**
     * How many squares wide and deep a room is.
     *
     * @return array{0: int, 1: int} Columns (along the length) and rows (along the width).
     */
    public static function size(float $length, float $width): array
    {
        return [
            max(1, (int) ceil($length / self::CELL - 0.001)),
            max(1, (int) ceil($width / self::CELL - 0.001)),
        ];
    }

    /**
     * Fit a plan to the room's size: missing squares become floor, extra
     * ones are dropped. A plan with no gaps, or no floor at all, is null.
     *
     * @return array{cell: float, rows: list<string>}|null
     */
    public static function normalise(mixed $plan, float $length, float $width): ?array
    {
        $given = is_array($plan) && is_array($plan['rows'] ?? null) ? array_values($plan['rows']) : [];
        [$columns, $rowCount] = self::size($length, $width);
        $rows = [];

        for ($row = 0; $row < $rowCount; $row++) {
            $line = is_string($given[$row] ?? null) ? $given[$row] : '';
            $cells = '';

            for ($column = 0; $column < $columns; $column++) {
                $cells .= ($line[$column] ?? self::FLOOR) === self::EMPTY ? self::EMPTY : self::FLOOR;
            }

            $rows[] = $cells;
        }

        $joined = implode('', $rows);

        if (! str_contains($joined, self::EMPTY) || ! str_contains($joined, self::FLOOR)) {
            return null;
        }

        return ['cell' => self::CELL, 'rows' => $rows];
    }

    /**
     * Whether every floor square joins up with the others, side to side.
     *
     * @param  list<string>  $rows
     */
    public static function isConnected(array $rows): bool
    {
        $floor = [];

        foreach ($rows as $row => $line) {
            foreach (str_split($line) as $column => $cell) {
                if ($cell === self::FLOOR) {
                    $floor["{$row},{$column}"] = [$row, $column];
                }
            }
        }

        if ($floor === []) {
            return false;
        }

        $queue = [reset($floor)];
        $seen = [array_key_first($floor) => true];

        while ($queue !== []) {
            [$row, $column] = array_shift($queue);

            foreach ([[1, 0], [-1, 0], [0, 1], [0, -1]] as [$down, $across]) {
                $key = ($row + $down).','.($column + $across);

                if (isset($floor[$key]) && ! isset($seen[$key])) {
                    $seen[$key] = true;
                    $queue[] = $floor[$key];
                }
            }
        }

        return count($seen) === count($floor);
    }

    /**
     * An L-shaped plan: the whole room with one corner cut out.
     *
     * @return array{cell: float, rows: list<string>}|null
     */
    public static function withCutCorner(float $length, float $width, string $corner, float $cutLength, float $cutWidth): ?array
    {
        [$columns, $rowCount] = self::size($length, $width);

        if (! in_array($corner, self::CORNERS, true) || $columns < 2 || $rowCount < 2) {
            return null;
        }

        $cutColumns = max(1, min($columns - 1, (int) round($cutLength / self::CELL)));
        $cutRows = max(1, min($rowCount - 1, (int) round($cutWidth / self::CELL)));
        $isBack = str_starts_with($corner, 'back');
        $isLeft = str_ends_with($corner, 'left');
        $rows = [];

        for ($row = 0; $row < $rowCount; $row++) {
            $inCutRows = $isBack ? $row < $cutRows : $row >= $rowCount - $cutRows;
            $cells = '';

            for ($column = 0; $column < $columns; $column++) {
                $inCutColumns = $isLeft ? $column < $cutColumns : $column >= $columns - $cutColumns;
                $cells .= $inCutRows && $inCutColumns ? self::EMPTY : self::FLOOR;
            }

            $rows[] = $cells;
        }

        return self::normalise(['rows' => $rows], $length, $width);
    }

    /**
     * The parts of the length × width that are not floor, as rectangles in
     * metres, with neighbouring squares merged.
     *
     * @param  array{rows?: list<string>}|null  $plan
     * @return list<array{min_x: float, max_x: float, min_z: float, max_z: float}>
     */
    public static function blockedZones(?array $plan, float $length, float $width): array
    {
        $rows = $plan['rows'] ?? [];
        $runs = [];

        foreach ($rows as $row => $line) {
            preg_match_all('/\.+/', $line, $matches, PREG_OFFSET_CAPTURE);

            foreach ($matches[0] as [$run, $start]) {
                $runs[] = ['row' => $row, 'start' => $start, 'end' => $start + strlen($run)];
            }
        }

        $zones = [];
        $open = [];

        foreach ($runs as $run) {
            $key = $run['start'].'-'.$run['end'];

            if (isset($open[$key]) && $zones[$open[$key]]['last_row'] === $run['row'] - 1) {
                $zones[$open[$key]]['last_row'] = $run['row'];

                continue;
            }

            $open[$key] = count($zones);
            $zones[] = [...$run, 'first_row' => $run['row'], 'last_row' => $run['row']];
        }

        return array_map(fn (array $zone) => [
            'min_x' => round(-$length / 2 + $zone['start'] * self::CELL, 3),
            'max_x' => round(min($length / 2, -$length / 2 + $zone['end'] * self::CELL), 3),
            'min_z' => round(-$width / 2 + $zone['first_row'] * self::CELL, 3),
            'max_z' => round(min($width / 2, -$width / 2 + ($zone['last_row'] + 1) * self::CELL), 3),
        ], $zones);
    }
}
