/**
 * Fit checks for placed furniture. Pieces only turn about the vertical
 * axis, so each one is an oriented rectangle on the floor plus a height
 * range: exact for boxes, and close for anything that stands on the floor.
 */

export type Placement = {
    x: number;
    y: number;
    z: number;
    /** Degrees about the vertical axis. */
    rotation: number;
    /** Current size in metres: length (local X), width (local Z), height. */
    length: number;
    width: number;
    height: number;
};

export type RoomBounds = {
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
    floor: number;
    ceiling: number;
    /** In a shaped room (an L, say), the parts with no floor. */
    blocked?: { minX: number; maxX: number; minZ: number; maxZ: number }[];
};

type Point = { x: number; z: number };

/** Ignore contact closer than 5 mm, so pieces can stand flush. */
const TOUCHING = 0.005;

export function corners(piece: Placement): Point[] {
    const angle = (piece.rotation * Math.PI) / 180;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const hx = piece.length / 2;
    const hz = piece.width / 2;

    // Three.js turns +X towards -Z for a positive angle about +Y.
    return [
        [-hx, -hz],
        [hx, -hz],
        [hx, hz],
        [-hx, hz],
    ].map(([lx, lz]) => ({
        x: piece.x + lx * cos + lz * sin,
        z: piece.z - lx * sin + lz * cos,
    }));
}

/** Half the floor area a turned piece covers along X and Z. */
export function halfExtents(piece: Placement): { x: number; z: number } {
    const angle = (piece.rotation * Math.PI) / 180;
    const cos = Math.abs(Math.cos(angle));
    const sin = Math.abs(Math.sin(angle));

    return {
        x: (piece.length * cos + piece.width * sin) / 2,
        z: (piece.length * sin + piece.width * cos) / 2,
    };
}

function project(points: Point[], axis: Point): [number, number] {
    let min = Infinity;
    let max = -Infinity;

    for (const point of points) {
        const value = point.x * axis.x + point.z * axis.z;
        min = Math.min(min, value);
        max = Math.max(max, value);
    }

    return [min, max];
}

/** Separating-axis test on the two floor rectangles, then the heights. */
export function overlaps(a: Placement, b: Placement): boolean {
    if (a.y + a.height - TOUCHING <= b.y || b.y + b.height - TOUCHING <= a.y) {
        return false;
    }

    const pa = corners(a);
    const pb = corners(b);

    for (const shape of [pa, pb]) {
        for (let i = 0; i < 2; i++) {
            const edge = {
                x: shape[i + 1].x - shape[i].x,
                z: shape[i + 1].z - shape[i].z,
            };
            const axis = { x: -edge.z, z: edge.x };
            const length = Math.hypot(axis.x, axis.z) || 1;
            axis.x /= length;
            axis.z /= length;
            const [minA, maxA] = project(pa, axis);
            const [minB, maxB] = project(pb, axis);

            if (maxA - TOUCHING <= minB || maxB - TOUCHING <= minA) {
                return false;
            }
        }
    }

    return true;
}

/** A part with no floor, as a block no piece may overlap at any height. */
function wallOff(rect: NonNullable<RoomBounds['blocked']>[number]): Placement {
    return {
        x: (rect.minX + rect.maxX) / 2,
        z: (rect.minZ + rect.maxZ) / 2,
        y: -1000,
        rotation: 0,
        length: rect.maxX - rect.minX,
        width: rect.maxZ - rect.minZ,
        height: 3000,
    };
}

/** Which walls, floor or ceiling a piece passes through. */
export function boundaryProblems(piece: Placement, room: RoomBounds): string[] {
    const problems: string[] = [];
    const points = corners(piece);
    const minX = Math.min(...points.map((p) => p.x));
    const maxX = Math.max(...points.map((p) => p.x));
    const minZ = Math.min(...points.map((p) => p.z));
    const maxZ = Math.max(...points.map((p) => p.z));

    if (minX < room.minX - TOUCHING || maxX > room.maxX + TOUCHING) {
        problems.push('Sticks out through a side wall');
    }

    if (minZ < room.minZ - TOUCHING || maxZ > room.maxZ + TOUCHING) {
        problems.push('Sticks out through the back or front wall');
    }

    if ((room.blocked ?? []).some((rect) => overlaps(piece, wallOff(rect)))) {
        problems.push('Stands where the room has no floor');
    }

    if (piece.y < room.floor - TOUCHING) {
        problems.push('Sinks below the floor');
    }

    if (piece.y + piece.height > room.ceiling + TOUCHING) {
        problems.push('Taller than the ceiling');
    }

    return problems;
}

/**
 * Keep a piece's centre where its footprint stays inside the walls and on
 * or above the floor. A piece wider than the room is centred instead.
 */
export function clampInside(piece: Placement, room: RoomBounds): Placement {
    const half = halfExtents(piece);
    const clampAxis = (value: number, min: number, max: number, h: number) =>
        max - min < h * 2
            ? (min + max) / 2
            : Math.min(Math.max(value, min + h), max - h);

    let x = clampAxis(piece.x, room.minX, room.maxX, half.x);
    let z = clampAxis(piece.z, room.minZ, room.maxZ, half.z);

    // In a shaped room, step out of any part with no floor the shortest way.
    for (let pass = 0; pass < 3; pass++) {
        for (const rect of room.blocked ?? []) {
            const inX = x + half.x > rect.minX && x - half.x < rect.maxX;
            const inZ = z + half.z > rect.minZ && z - half.z < rect.maxZ;

            if (!inX || !inZ) {
                continue;
            }

            const moves = [
                { x: rect.minX - half.x - x, z: 0 },
                { x: rect.maxX + half.x - x, z: 0 },
                { x: 0, z: rect.minZ - half.z - z },
                { x: 0, z: rect.maxZ + half.z - z },
            ]
                .filter(
                    (move) =>
                        x + move.x - half.x >= room.minX - TOUCHING &&
                        x + move.x + half.x <= room.maxX + TOUCHING &&
                        z + move.z - half.z >= room.minZ - TOUCHING &&
                        z + move.z + half.z <= room.maxZ + TOUCHING,
                )
                .sort(
                    (a, b) =>
                        Math.abs(a.x) +
                        Math.abs(a.z) -
                        Math.abs(b.x) -
                        Math.abs(b.z),
                );

            if (moves[0]) {
                x += moves[0].x;
                z += moves[0].z;
            }
        }
    }

    return { ...piece, x, z, y: Math.max(piece.y, room.floor) };
}

/** Start near the room centre and use a clear spot when one can be found. */
export function initialPlacement(
    piece: Placement,
    room: RoomBounds,
    occupied: Placement[],
): Placement {
    const centre = clampInside(piece, room);
    const clear = (candidate: Placement) =>
        boundaryProblems(candidate, room).length === 0 &&
        !occupied.some((existing) => overlaps(candidate, existing));

    if (clear(centre)) {
        return centre;
    }

    const candidates: Placement[] = [];
    const minX = room.minX + piece.length / 2;
    const maxX = room.maxX - piece.length / 2;
    const minZ = room.minZ + piece.width / 2;
    const maxZ = room.maxZ - piece.width / 2;

    if (minX > maxX || minZ > maxZ) {
        return centre;
    }

    for (let x = 0; x <= 8; x++) {
        for (let z = 0; z <= 8; z++) {
            candidates.push({
                ...centre,
                x: minX + ((maxX - minX) * x) / 8,
                z: minZ + ((maxZ - minZ) * z) / 8,
            });
        }
    }

    const distance = (candidate: Placement) =>
        Math.hypot(candidate.x - centre.x, candidate.z - centre.z);
    candidates.sort((a, b) => distance(a) - distance(b));

    return candidates.find(clear) ?? centre;
}

export type Conflict = {
    /** Other pieces this one overlaps, by key. */
    overlaps: string[];
    walls: string[];
};

/** Every piece's fit problems. Pieces with none are left out. */
export function findConflicts(
    pieces: Map<string, Placement>,
    room: RoomBounds,
): Map<string, Conflict> {
    const result = new Map<string, Conflict>();
    const keys = [...pieces.keys()];
    const entry = (key: string) => {
        if (!result.has(key)) {
            result.set(key, { overlaps: [], walls: [] });
        }

        return result.get(key) as Conflict;
    };

    keys.forEach((key, index) => {
        const piece = pieces.get(key) as Placement;
        const walls = boundaryProblems(piece, room);

        if (walls.length > 0) {
            entry(key).walls = walls;
        }

        for (const other of keys.slice(index + 1)) {
            if (overlaps(piece, pieces.get(other) as Placement)) {
                entry(key).overlaps.push(other);
                entry(other).overlaps.push(key);
            }
        }
    });

    return result;
}

/**
 * The free spot nearest the middle of the room for a new piece, searched
 * in widening rings of 25 cm. Falls back to the middle when the room is full.
 */
export function findFreeSpot(
    piece: Placement,
    others: Placement[],
    room: RoomBounds,
): Placement {
    const centre = {
        x: (room.minX + room.maxX) / 2,
        z: (room.minZ + room.maxZ) / 2,
    };
    const step = 0.25;
    const reach = Math.ceil(
        Math.max(room.maxX - room.minX, room.maxZ - room.minZ) / step,
    );

    for (let ring = 0; ring <= reach; ring++) {
        for (let i = -ring; i <= ring; i++) {
            for (let j = -ring; j <= ring; j++) {
                if (Math.max(Math.abs(i), Math.abs(j)) !== ring) {
                    continue;
                }

                const candidate = clampInside(
                    {
                        ...piece,
                        x: centre.x + i * step,
                        z: centre.z + j * step,
                    },
                    room,
                );

                if (
                    boundaryProblems(candidate, room).length === 0 &&
                    !others.some((other) => overlaps(candidate, other))
                ) {
                    return candidate;
                }
            }
        }
    }

    return clampInside({ ...piece, x: centre.x, z: centre.z }, room);
}

/** The highest top a small piece may be stood on, such as a desk or a chest, in metres. */
export const HIGHEST_SURFACE = 1.3;

/** Whether a point on the floor plan lies within a piece's footprint. */
function covers(piece: Placement, point: Point): boolean {
    const angle = (piece.rotation * Math.PI) / 180;
    const dx = point.x - piece.x;
    const dz = point.z - piece.z;
    // Undo the piece's turn (see corners) to measure in its own axes.
    const along = dx * Math.cos(angle) - dz * Math.sin(angle);
    const across = dx * Math.sin(angle) + dz * Math.cos(angle);

    return (
        Math.abs(along) <= piece.length / 2 &&
        Math.abs(across) <= piece.width / 2
    );
}

/**
 * Where a small piece, such as a table lamp, comes to rest: on top of the
 * piece under its centre, such as a desk or a bedside table, when that top
 * is low enough to stand things on and the piece still fits under the
 * ceiling; otherwise on the floor.
 */
export function restingHeight(
    piece: Placement,
    surfaces: Placement[],
    room: RoomBounds,
): number {
    const tops = surfaces
        .filter((surface) => covers(surface, piece))
        .map((surface) => surface.y + surface.height)
        .filter(
            (top) =>
                top <= room.floor + HIGHEST_SURFACE &&
                top + piece.height <= room.ceiling + TOUCHING,
        );

    return Math.max(room.floor, ...tops);
}
