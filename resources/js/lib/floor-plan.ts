import type { FloorPlan } from '@/types';

/**
 * A room's shape as a grid of half-metre floor squares over its length ×
 * width: '#' is floor and '.' is none. Row 0 is the back wall (z = -width/2)
 * and column 0 the left wall (x = -length/2). The last row and column are cut
 * short when the room is not a whole number of squares. Matches
 * App\Support\FloorPlan on the server.
 */

export const CELL = 0.5;
export const FLOOR = '#';
export const EMPTY = '.';

export type Rect = { minX: number; maxX: number; minZ: number; maxZ: number };

/** A stretch of wall along a grid line, with the side the room is on. */
export type WallSegment = {
    /** 'x' runs along the length (a back or front wall); 'z' along the width. */
    axis: 'x' | 'z';
    /** Where the line is: z for an 'x' wall, x for a 'z' wall. */
    at: number;
    from: number;
    to: number;
    /** Unit direction into the room: x and z. */
    inward: { x: number; z: number };
};

/** Columns (along the length) and rows (along the width). */
export function gridSize(
    length: number,
    width: number,
): { columns: number; rows: number } {
    return {
        columns: Math.max(1, Math.ceil(length / CELL - 0.001)),
        rows: Math.max(1, Math.ceil(width / CELL - 0.001)),
    };
}

/** Every square floor. */
export function fullPlan(length: number, width: number): FloorPlan {
    const { columns, rows } = gridSize(length, width);

    return {
        cell: CELL,
        rows: Array.from({ length: rows }, () => FLOOR.repeat(columns)),
    };
}

/** Fit a plan to a new room size: new squares are floor, extra ones dropped. */
export function fitPlan(
    plan: FloorPlan | null,
    length: number,
    width: number,
): FloorPlan {
    const { columns, rows } = gridSize(length, width);

    return {
        cell: CELL,
        rows: Array.from({ length: rows }, (_, row) =>
            Array.from({ length: columns }, (_, column) =>
                plan?.rows[row]?.[column] === EMPTY ? EMPTY : FLOOR,
            ).join(''),
        ),
    };
}

/** A plan with no gaps is just a rectangle, stored as null. */
export function isRectangle(plan: FloorPlan | null): boolean {
    return !plan || plan.rows.every((row) => !row.includes(EMPTY));
}

export function isFloor(plan: FloorPlan, row: number, column: number): boolean {
    return plan.rows[row]?.[column] === FLOOR;
}

export function setCell(
    plan: FloorPlan,
    row: number,
    column: number,
    floor: boolean,
): FloorPlan {
    return {
        ...plan,
        rows: plan.rows.map((line, index) =>
            index === row
                ? line.slice(0, column) +
                  (floor ? FLOOR : EMPTY) +
                  line.slice(column + 1)
                : line,
        ),
    };
}

export function floorArea(
    plan: FloorPlan | null,
    length: number,
    width: number,
): number {
    if (!plan) {
        return length * width;
    }

    return rects(plan, length, width, FLOOR).reduce(
        (sum, rect) => sum + (rect.maxX - rect.minX) * (rect.maxZ - rect.minZ),
        0,
    );
}

/** Whether every floor square joins the others, side to side. */
export function isConnected(plan: FloorPlan): boolean {
    const floor: string[] = [];
    plan.rows.forEach((line, row) =>
        line.split('').forEach((cell, column) => {
            if (cell === FLOOR) {
                floor.push(`${row},${column}`);
            }
        }),
    );

    if (floor.length === 0) {
        return false;
    }

    const seen = new Set([floor[0]]);
    const queue = [floor[0]];
    const all = new Set(floor);

    while (queue.length > 0) {
        const [row, column] = (queue.shift() as string).split(',').map(Number);

        for (const [down, across] of [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
        ]) {
            const key = `${row + down},${column + across}`;

            if (all.has(key) && !seen.has(key)) {
                seen.add(key);
                queue.push(key);
            }
        }
    }

    return seen.size === all.size;
}

/** The plan as an L: the whole room with one corner cut out. */
export function lShape(
    length: number,
    width: number,
    corner: 'back_left' | 'back_right' | 'front_left' | 'front_right',
): FloorPlan {
    const { columns, rows } = gridSize(length, width);
    const cutColumns = Math.max(
        1,
        Math.min(columns - 1, Math.round(columns / 2)),
    );
    const cutRows = Math.max(1, Math.min(rows - 1, Math.round(rows / 2)));
    const isBack = corner.startsWith('back');
    const isLeft = corner.endsWith('left');

    return {
        cell: CELL,
        rows: Array.from({ length: rows }, (_, row) =>
            Array.from({ length: columns }, (_, column) => {
                const inRows = isBack ? row < cutRows : row >= rows - cutRows;
                const inColumns = isLeft
                    ? column < cutColumns
                    : column >= columns - cutColumns;

                return inRows && inColumns ? EMPTY : FLOOR;
            }).join(''),
        ),
    };
}

/** Where a square is, in metres. */
export function cellRect(
    row: number,
    column: number,
    length: number,
    width: number,
): Rect {
    const minX = -length / 2 + column * CELL;
    const minZ = -width / 2 + row * CELL;

    return {
        minX,
        maxX: Math.min(length / 2, minX + CELL),
        minZ,
        maxZ: Math.min(width / 2, minZ + CELL),
    };
}

/** Squares of one kind merged into as few rectangles as easily found. */
function rects(
    plan: FloorPlan,
    length: number,
    width: number,
    kind: string,
): Rect[] {
    type Run = { start: number; end: number; first: number; last: number };
    const done: Run[] = [];
    let open: Run[] = [];

    plan.rows.forEach((line, row) => {
        const runs: { start: number; end: number }[] = [];
        let start = -1;

        for (let column = 0; column <= line.length; column++) {
            const matches = line[column] === kind;

            if (matches && start < 0) {
                start = column;
            } else if (!matches && start >= 0) {
                runs.push({ start, end: column });
                start = -1;
            }
        }

        const next: Run[] = [];

        for (const run of runs) {
            const above = open.find(
                (candidate) =>
                    candidate.start === run.start && candidate.end === run.end,
            );

            if (above) {
                above.last = row;
                next.push(above);
            } else {
                next.push({ ...run, first: row, last: row });
            }
        }

        done.push(...open.filter((run) => !next.includes(run)));
        open = next;
    });
    done.push(...open);

    return done.map((run) => {
        const from = cellRect(run.first, run.start, length, width);
        const to = cellRect(run.last, run.end - 1, length, width);

        return {
            minX: from.minX,
            maxX: to.maxX,
            minZ: from.minZ,
            maxZ: to.maxZ,
        };
    });
}

/** The floor, as rectangles. A plain room is one rectangle. */
export function floorRects(
    plan: FloorPlan | null,
    length: number,
    width: number,
): Rect[] {
    return plan
        ? rects(plan, length, width, FLOOR)
        : [
              {
                  minX: -length / 2,
                  maxX: length / 2,
                  minZ: -width / 2,
                  maxZ: width / 2,
              },
          ];
}

/** Where there is no floor inside the length × width. */
export function blockedRects(
    plan: FloorPlan | null,
    length: number,
    width: number,
): Rect[] {
    return plan ? rects(plan, length, width, EMPTY) : [];
}

/**
 * The room's walls: every edge between floor and no floor (or the outside),
 * with neighbouring edges on one line joined into one wall.
 */
export function wallSegments(
    plan: FloorPlan | null,
    length: number,
    width: number,
): WallSegment[] {
    const grid = plan ?? fullPlan(length, width);
    const { columns, rows } = gridSize(length, width);
    const floorAt = (row: number, column: number) =>
        row >= 0 &&
        row < rows &&
        column >= 0 &&
        column < columns &&
        isFloor(grid, row, column);
    const pieces = new Map<string, WallSegment[]>();
    const add = (segment: WallSegment) => {
        const key = `${segment.axis}|${segment.at.toFixed(3)}|${segment.inward.x}|${segment.inward.z}`;
        const list = pieces.get(key) ?? [];
        list.push(segment);
        pieces.set(key, list);
    };

    for (let row = 0; row < rows; row++) {
        for (let column = 0; column < columns; column++) {
            if (!floorAt(row, column)) {
                continue;
            }

            const rect = cellRect(row, column, length, width);

            if (!floorAt(row - 1, column)) {
                add({
                    axis: 'x',
                    at: rect.minZ,
                    from: rect.minX,
                    to: rect.maxX,
                    inward: { x: 0, z: 1 },
                });
            }

            if (!floorAt(row + 1, column)) {
                add({
                    axis: 'x',
                    at: rect.maxZ,
                    from: rect.minX,
                    to: rect.maxX,
                    inward: { x: 0, z: -1 },
                });
            }

            if (!floorAt(row, column - 1)) {
                add({
                    axis: 'z',
                    at: rect.minX,
                    from: rect.minZ,
                    to: rect.maxZ,
                    inward: { x: 1, z: 0 },
                });
            }

            if (!floorAt(row, column + 1)) {
                add({
                    axis: 'z',
                    at: rect.maxX,
                    from: rect.minZ,
                    to: rect.maxZ,
                    inward: { x: -1, z: 0 },
                });
            }
        }
    }

    const merged: WallSegment[] = [];

    for (const list of pieces.values()) {
        list.sort((a, b) => a.from - b.from);
        let current = { ...list[0] };

        for (const segment of list.slice(1)) {
            if (Math.abs(segment.from - current.to) < 1e-6) {
                current.to = segment.to;
            } else {
                merged.push(current);
                current = { ...segment };
            }
        }

        merged.push(current);
    }

    return merged;
}

/**
 * The wall a door or window named after a side of the room sits on: the
 * wall facing that way that covers its position, nearest the outside.
 */
export function wallForOpening(
    walls: WallSegment[],
    side: string,
    offset: number,
): WallSegment | null {
    const facing: Record<string, { x: number; z: number }> = {
        back: { x: 0, z: 1 },
        front: { x: 0, z: -1 },
        left: { x: 1, z: 0 },
        right: { x: -1, z: 0 },
    };
    const inward = facing[side];

    if (!inward) {
        return null;
    }

    const candidates = walls.filter(
        (wall) =>
            wall.inward.x === inward.x &&
            wall.inward.z === inward.z &&
            offset >= wall.from - 1e-6 &&
            offset <= wall.to + 1e-6,
    );

    // The outermost: furthest from the centre against the inward direction.
    candidates.sort((a, b) => (inward.x + inward.z) * (a.at - b.at));

    return candidates[0] ?? null;
}
