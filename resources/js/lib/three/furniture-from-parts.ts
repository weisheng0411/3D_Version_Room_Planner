import {
    BoxGeometry,
    CylinderGeometry,
    Group,
    Mesh,
    MeshStandardMaterial,
} from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';

/** One part of a piece, as Gemini read it from the photo, in metres. */
export type FurniturePart = {
    shape: 'box' | 'cylinder';
    /** Centre, left (-) to right (+). */
    x: number;
    /** Height of the part's bottom above the floor. */
    y: number;
    /** Centre, back (-) to front (+). */
    z: number;
    width: number;
    height: number;
    depth: number;
    colour: string;
};

/**
 * A simple 3D copy of the piece: each part a box or an upright cylinder,
 * standing on the floor at the origin. Parts of one colour share a material.
 */
export function buildFurniture(parts: FurniturePart[]): Group {
    const group = new Group();
    group.name = 'Furniture';
    const materials = new Map<string, MeshStandardMaterial>();

    parts.forEach((part, index) => {
        let material = materials.get(part.colour);

        if (!material) {
            material = new MeshStandardMaterial({
                color: part.colour,
                roughness: 0.75,
                metalness: 0,
            });
            materials.set(part.colour, material);
        }

        const geometry =
            part.shape === 'cylinder'
                ? new CylinderGeometry(
                      part.width / 2,
                      part.width / 2,
                      part.height,
                      24,
                  )
                : new BoxGeometry(part.width, part.height, part.depth);
        const mesh = new Mesh(geometry, material);
        mesh.name = `Part ${index + 1}`;
        mesh.position.set(part.x, part.y + part.height / 2, part.z);
        group.add(mesh);
    });

    return group;
}

/** The piece as a .glb file, ready to use like an uploaded model. */
export async function furnitureGlb(
    parts: FurniturePart[],
    fileName: string,
): Promise<File> {
    const group = buildFurniture(parts);
    const buffer = (await new GLTFExporter().parseAsync(group, {
        binary: true,
    })) as ArrayBuffer;

    group.traverse((object) => {
        if (object instanceof Mesh) {
            object.geometry.dispose();
        }
    });

    return new File([buffer], fileName, { type: 'model/gltf-binary' });
}
