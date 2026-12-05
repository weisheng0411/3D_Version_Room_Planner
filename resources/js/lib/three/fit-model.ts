import { Box3, Group, Vector3 } from 'three';
import type { Object3D } from 'three';

/** Real-world size in metres. Length runs along X, width (depth) along Z. */
export type Dimensions = { length: number; width: number; height: number };

export type FitResult = {
    /** The model, wrapped so its base centre sits at the origin. */
    object: Group;
    /** The model's physical bounds after applying the provider's dimensions. */
    fitted: Dimensions;
    /** A flat model cannot gain thickness from scaling alone. */
    strategy: 'exact' | 'flat';
    /** True when the model was turned 90° so its footprint aligns with the stated size. */
    turned: boolean;
};

export function measure(object: Object3D): Dimensions {
    const size = new Box3().setFromObject(object).getSize(new Vector3());

    return { length: size.x, width: size.z, height: size.y };
}

/** Fit each model axis to the provider's dimensions, then centre its base on the floor. */
export function fitModel(model: Object3D, target: Dimensions): FitResult {
    const oriented = new Group();
    oriented.add(model);

    const box = new Box3().setFromObject(oriented, true);
    if (box.isEmpty()) {
        throw new Error('The model has no measurable bounds.');
    }

    const original = box.getSize(new Vector3());
    const modelIsLong = original.x >= original.z;
    const targetIsLong = target.length >= target.width;
    const aspectGap =
        Math.abs(original.x - original.z) /
        Math.max(original.x, original.z, 1e-6);
    const turned = modelIsLong !== targetIsLong && aspectGap > 0.15;

    if (turned) {
        oriented.rotation.y = Math.PI / 2;
        box.setFromObject(oriented, true);
        box.getSize(original);
    }

    const epsilon = Math.max(original.x, original.y, original.z) * 1e-10;
    const factors = new Vector3(
        original.x > epsilon ? target.length / original.x : 1,
        original.y > epsilon ? target.height / original.y : 1,
        original.z > epsilon ? target.width / original.z : 1,
    );
    const strategy =
        Math.min(original.x, original.y, original.z) > epsilon
            ? 'exact'
            : 'flat';

    const scaled = new Group();
    scaled.add(oriented);
    scaled.scale.copy(factors);
    box.min.multiply(factors);
    box.max.multiply(factors);
    const centre = box.getCenter(new Vector3());
    scaled.position.set(-centre.x, -box.min.y, -centre.z);

    const object = new Group();
    object.add(scaled);
    object.updateMatrixWorld(true);

    const size = box.getSize(new Vector3());

    return {
        object,
        fitted: { length: size.x, width: size.z, height: size.y },
        strategy,
        turned,
    };
}

/**
 * An uploaded room is kept exactly as modelled, only moved so its floor
 * centre is the origin. Models authored in centimetres are scaled to metres.
 */
export function placeRoom(model: Object3D): {
    object: Group;
    size: Dimensions;
    convertedFromCentimetres: boolean;
} {
    const object = new Group();
    object.add(model);

    let size = measure(model);
    const convertedFromCentimetres =
        Math.max(size.length, size.width, size.height) > 100;

    if (convertedFromCentimetres) {
        model.scale.multiplyScalar(0.01);
        model.updateMatrixWorld(true);
        size = measure(model);
    }

    const box = new Box3().setFromObject(model);
    const centre = box.getCenter(new Vector3());
    model.position.x -= centre.x;
    model.position.z -= centre.z;
    model.position.y -= box.min.y;
    object.updateMatrixWorld(true);

    return { object, size, convertedFromCentimetres };
}
