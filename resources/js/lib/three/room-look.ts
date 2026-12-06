import {
    BoxGeometry,
    CanvasTexture,
    Group,
    Mesh,
    MeshStandardMaterial,
    PlaneGeometry,
    RepeatWrapping,
    SRGBColorSpace,
} from 'three';
import type { RoomOpening, RoomStyle } from '@/types';

/**
 * The look of a room built from a photo: a floor texture for its finish,
 * and windows and doors drawn on the inside of its walls. Openings are
 * flat panels rather than holes, which keeps the walls simple boxes.
 */

type Finish = RoomStyle['floor'];

/** Metres of floor one copy of each texture covers. */
const TILE_SIZE: Record<Finish, number> = {
    light_wood: 1.2,
    dark_wood: 1.2,
    tile: 1.2,
    concrete: 2,
    carpet: 1,
};

/** Base colour of each finish, also used where textures are unavailable. */
export const FLOOR_COLOURS: Record<Finish, string> = {
    light_wood: '#cfa97c',
    dark_wood: '#6f4a31',
    tile: '#e9e6e1',
    concrete: '#b8b4ad',
    carpet: '#cbbfae',
};

/** A floor material for the finish, repeated to the room's real size. */
export function floorMaterial(
    finish: Finish,
    length: number,
    width: number,
): MeshStandardMaterial {
    const material = new MeshStandardMaterial({
        color: '#ffffff',
        roughness: finish === 'tile' ? 0.45 : 0.85,
    });
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const context = canvas.getContext('2d');

    if (!context) {
        material.color.set(FLOOR_COLOURS[finish]);

        return material;
    }

    paintFloor(context, finish);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.wrapS = RepeatWrapping;
    texture.wrapT = RepeatWrapping;
    texture.repeat.set(length / TILE_SIZE[finish], width / TILE_SIZE[finish]);
    texture.anisotropy = 4;
    material.map = texture;

    return material;
}

function paintFloor(context: CanvasRenderingContext2D, finish: Finish): void {
    const size = 512;
    const base = FLOOR_COLOURS[finish];
    context.fillStyle = base;
    context.fillRect(0, 0, size, size);

    if (finish === 'light_wood' || finish === 'dark_wood') {
        paintPlanks(context, base, size);

        return;
    }

    if (finish === 'tile') {
        // Two 0.6 m tiles each way, with grout lines.
        context.fillStyle = 'rgba(120, 112, 100, 0.35)';

        for (const at of [0, size / 2]) {
            context.fillRect(at, 0, 3, size);
            context.fillRect(0, at, size, 3);
        }

        return;
    }

    // Concrete and carpet: a fine, even speckle.
    const dots = finish === 'carpet' ? 9000 : 4000;

    for (let index = 0; index < dots; index++) {
        const light = Math.random() > 0.5;
        context.fillStyle = light
            ? 'rgba(255, 255, 255, 0.12)'
            : 'rgba(0, 0, 0, 0.08)';
        context.fillRect(
            Math.random() * size,
            Math.random() * size,
            finish === 'carpet' ? 2 : 3,
            finish === 'carpet' ? 2 : 3,
        );
    }
}

/** Planks across the 1.2 m tile, each about 15 cm wide. */
const PLANK_ROWS = 8;

/**
 * Long, narrow planks with calm colour changes and a fine grain, like a
 * real wooden floor. Board ends are staggered from row to row, and a board
 * that runs off one edge carries on at the other, so tiles join without a
 * seam. A fixed seed keeps the floor the same every time it is drawn.
 */
function paintPlanks(
    context: CanvasRenderingContext2D,
    base: string,
    size: number,
): void {
    const random = seededRandom(7);
    const rowHeight = size / PLANK_ROWS;

    for (let row = 0; row < PLANK_ROWS; row++) {
        const top = row * rowHeight;
        // Two boards per row, each 0.6 m long; the joint moves from row to row.
        const joint = ((row * 3) % PLANK_ROWS) / PLANK_ROWS;

        for (const start of [joint, joint + 0.5]) {
            const left = (start % 1) * size;
            const tone = shade(base, Math.round((random() - 0.5) * 3));

            for (const offset of [0, -size]) {
                context.fillStyle = tone;
                context.fillRect(left + offset, top, size / 2, rowHeight);
            }

            // Fine grain running along the board.
            for (let line = 0; line < 6; line++) {
                const y = top + 2 + random() * (rowHeight - 4);
                context.fillStyle = `rgba(0, 0, 0, ${0.025 + random() * 0.035})`;

                for (const offset of [0, -size]) {
                    context.fillRect(left + offset, y, size / 2, 1);
                }
            }

            // The joint at the end of the board.
            context.fillStyle = 'rgba(0, 0, 0, 0.12)';
            context.fillRect(left, top, 1, rowHeight);
        }

        // The long gap between rows.
        context.fillStyle = 'rgba(0, 0, 0, 0.14)';
        context.fillRect(0, top, size, 1);
    }
}

/** A small repeatable random number source, so textures look the same each time. */
function seededRandom(seed: number): () => number {
    let state = seed;

    return () => {
        state = (state * 1664525 + 1013904223) % 4294967296;

        return state / 4294967296;
    };
}

/** Lighten (positive) or darken (negative) a hex colour by small steps. */
function shade(hex: string, steps: number): string {
    const value = Number.parseInt(hex.slice(1), 16);
    const channel = (shift: number) =>
        Math.max(0, Math.min(255, ((value >> shift) & 255) + steps * 6));

    return `rgb(${channel(16)}, ${channel(8)}, ${channel(0)})`;
}

const frameMaterial = new MeshStandardMaterial({
    color: '#f4f2ee',
    roughness: 0.6,
});
const glassMaterial = new MeshStandardMaterial({
    color: '#cfe4ee',
    emissive: '#9fc3d6',
    emissiveIntensity: 0.35,
    roughness: 0.15,
    metalness: 0.1,
});
const doorMaterial = new MeshStandardMaterial({
    color: '#a37853',
    roughness: 0.7,
});
const handleMaterial = new MeshStandardMaterial({
    color: '#5b5650',
    metalness: 0.6,
    roughness: 0.35,
});

/**
 * A window or door as seen from inside the room, centred on the opening,
 * facing +z. The caller turns it to face into the room.
 */
export function openingModel(opening: RoomOpening): Group {
    const group = new Group();
    const frame = 0.06;
    const outer = new Mesh(
        new PlaneGeometry(opening.width + frame * 2, opening.height + frame),
        frameMaterial,
    );
    outer.position.y = frame / 2;
    group.add(outer);

    if (opening.type === 'door') {
        const panel = new Mesh(
            new PlaneGeometry(opening.width, opening.height),
            doorMaterial,
        );
        panel.position.z = 0.004;
        const handle = new Mesh(
            new BoxGeometry(0.12, 0.03, 0.04),
            handleMaterial,
        );
        handle.position.set(
            opening.width / 2 - 0.12,
            -opening.height / 2 + 1.0,
            0.02,
        );
        group.add(panel, handle);
    } else {
        const glass = new Mesh(
            new PlaneGeometry(opening.width - 0.04, opening.height - 0.04),
            glassMaterial,
        );
        glass.position.z = 0.004;
        const mullion = new Mesh(
            new PlaneGeometry(0.04, opening.height - 0.04),
            frameMaterial,
        );
        mullion.position.z = 0.008;
        const sill = new Mesh(
            new BoxGeometry(opening.width + frame * 2, 0.03, 0.1),
            frameMaterial,
        );
        sill.position.set(0, -opening.height / 2 - 0.015, 0.05);
        group.add(glass, mullion, sill);
    }

    group.traverse((child) => {
        child.castShadow = false;
        child.receiveShadow = true;
    });

    return group;
}
