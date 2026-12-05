import { measure } from '@/lib/three/fit-model';
import type { Dimensions } from '@/lib/three/fit-model';
import { loadModel } from '@/lib/three/load-model';

export type ModelSize = {
    /** The model's size in metres, long side as the length. */
    size: Dimensions;
    /** The file was authored in centimetres or millimetres and converted. */
    convertedFrom: 'cm' | 'mm' | null;
    /**
     * Its longest side is exactly 1 m. AI generators (Modly among them)
     * usually scale models this way, so the shape is right but not the size.
     */
    looksNormalised: boolean;
};

/** Anything longer than this is not furniture in metres. */
const LARGEST_PIECE_M = 20;

/**
 * Read a model's own size from its geometry. glTF is authored in metres, but
 * files exported in centimetres or millimetres are recognised and converted.
 */
export async function measureModel(url: string): Promise<ModelSize> {
    const raw = measure(await loadModel(url));
    const longest = Math.max(raw.length, raw.width, raw.height);
    const convertedFrom =
        longest > LARGEST_PIECE_M * 100
            ? 'mm'
            : longest > LARGEST_PIECE_M
              ? 'cm'
              : null;
    const factor =
        convertedFrom === 'mm' ? 0.001 : convertedFrom === 'cm' ? 0.01 : 1;
    const size = {
        length: Math.max(raw.length, raw.width) * factor,
        width: Math.min(raw.length, raw.width) * factor,
        height: raw.height * factor,
    };

    return {
        size,
        convertedFrom,
        looksNormalised:
            convertedFrom === null &&
            Math.abs(Math.max(size.length, size.width, size.height) - 1) <
                0.005,
    };
}

/**
 * The model's proportions scaled so one side matches a real measurement.
 */
export function scaleToMeasurement(
    size: Dimensions,
    side: keyof Dimensions,
    metres: number,
): Dimensions {
    const ratio = metres / size[side];

    return {
        length: size.length * ratio,
        width: size.width * ratio,
        height: size.height * ratio,
    };
}
