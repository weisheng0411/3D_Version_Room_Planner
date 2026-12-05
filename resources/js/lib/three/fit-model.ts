import { Box3, Group, Vector3 } from 'three';
import type { Object3D } from 'three';

/** Real-world size in metres. Length runs along X, width (depth) along Z. */
export type Dimensions = { length: number; width: number; height: number };

export type FitResult = {
    /** The model, wrapped so its base centre sits at the origin. */
    object: Group;
    /** The model's own size as authored, before any scaling. */
    original: Dimensions;
    /** Its size once fitted, which is what the room uses. */
    fitted: Dimensions;
    /** How the stated size was reached. */
    strategy: 'exact' | 'uniform';
    /** True when the model was turned 90° so its long side runs along the length. */
    turned: boolean;
    /** Largest difference between the model's proportions and the stated size, 0–1. */
    mismatch: number;
};

/** Up to this much stretch on any axis is invisible, so the stated size is matched exactly. */
const EXACT_TOLERANCE = 0.1;

export function measure(object: Object3D): Dimensions {
    const size = new Box3().setFromObject(object).getSize(new Vector3());

    return { length: size.x, width: size.z, height: size.y };
}

/**
 * Scale an original model to the provider's stated dimensions without
 * touching its geometry, textures or materials.
 *
 * 1. Measure the model with THREE.Box3.
 * 2. If its long side runs along Z while the stated length is the long
 *    side, turn it 90° so the axes line up.
 * 3. Work out the scale needed on each axis. When those agree to within
 *    10%, scale each axis to match the stated size exactly. When they don't,
 *    the model's proportions differ from the stated size, so scale it
 *    uniformly to fit inside the stated box: its shape is kept and it is
 *    never larger than stated.
 * 4. Move it so the centre of its base sits at the origin, on the floor.
 */
export function fitModel(model: Object3D, target: Dimensions): FitResult {
    const inner = new Group();
    inner.add(model);

    let original = measure(model);
    const modelIsLong = original.length >= original.width;
    const targetIsLong = target.length >= target.width;
    const aspectGap =
        Math.abs(original.length - original.width) /
        Math.max(original.length, original.width, 1e-6);
    const turned = modelIsLong !== targetIsLong && aspectGap > 0.15;

    if (turned) {
        model.rotation.y += Math.PI / 2;
        model.updateMatrixWorld(true);
        original = measure(inner);
    }

    const safe = (value: number) => Math.max(value, 1e-6);
    const factors = new Vector3(
        target.length / safe(original.length),
        target.height / safe(original.height),
        target.width / safe(original.width),
    );
    const largest = Math.max(factors.x, factors.y, factors.z);
    const smallest = Math.min(factors.x, factors.y, factors.z);
    const mismatch = 1 - smallest / largest;
    const strategy = mismatch <= EXACT_TOLERANCE ? 'exact' : 'uniform';

    if (strategy === 'exact') {
        inner.scale.copy(factors);
    } else {
        inner.scale.setScalar(smallest);
    }

    inner.updateMatrixWorld(true);
    const box = new Box3().setFromObject(inner);
    const centre = box.getCenter(new Vector3());
    inner.position.set(-centre.x, -box.min.y, -centre.z);

    const object = new Group();
    object.add(inner);
    object.updateMatrixWorld(true);

    return {
        object,
        original,
        fitted: measure(object),
        strategy,
        turned,
        mismatch,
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
