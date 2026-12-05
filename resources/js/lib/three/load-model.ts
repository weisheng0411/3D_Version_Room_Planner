import type { Object3D } from 'three';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';

let loader: GLTFLoader | null = null;
const cache = new Map<string, Promise<GLTF>>();

/**
 * One GLTFLoader for the whole app. It reads compressed models too: Draco
 * geometry and meshopt buffers, decoded in the browser.
 */
function gltfLoader(): GLTFLoader {
    if (!loader) {
        const draco = new DRACOLoader();
        draco.setDecoderPath('/vendor/draco/');
        draco.setDecoderConfig({ type: 'wasm' });
        loader = new GLTFLoader();
        loader.setDRACOLoader(draco);
        loader.setMeshoptDecoder(MeshoptDecoder);
    }

    return loader;
}

/**
 * Load a .glb or .gltf from a URL (or a blob: URL for a file not yet
 * uploaded). Each URL is fetched once; every caller gets its own copy of
 * the scene that shares the original geometry, textures and materials.
 */
export async function loadModel(
    url: string,
    onProgress?: (fraction: number) => void,
): Promise<Object3D> {
    let pending = cache.get(url);

    if (!pending) {
        pending = gltfLoader().loadAsync(url, (event) => {
            if (event.lengthComputable && onProgress) {
                onProgress(event.loaded / event.total);
            }
        });
        cache.set(url, pending);
        pending.catch(() => cache.delete(url));
    }

    const gltf = await pending;

    return clone(gltf.scene);
}

/** Forget a cached model, e.g. a local preview that was replaced. */
export function forgetModel(url: string): void {
    cache.delete(url);
}

/** Turn a loader failure into something a person can act on. */
export function describeLoadError(error: unknown): string {
    const message = error instanceof Error ? error.message : String(error);

    if (/404|not found/i.test(message)) {
        return 'The model file could not be found.';
    }

    if (/draco/i.test(message)) {
        return 'This model uses Draco compression that could not be decoded.';
    }

    if (/KHR_|extension/i.test(message)) {
        return `This model needs a glTF extension that is not supported: ${message}`;
    }

    return 'This file could not be read as a glTF 2.0 model.';
}
