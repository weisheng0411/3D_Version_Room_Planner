import {
    ACESFilmicToneMapping,
    PerspectiveCamera,
    SRGBColorSpace,
    WebGLRenderer,
} from 'three';
import type { Scene } from 'three';
import { fitModel } from '@/lib/three/fit-model';
import type { Dimensions } from '@/lib/three/fit-model';
import { loadModel } from '@/lib/three/load-model';
import { addLights, frame, stageScene } from '@/lib/three/stage';

const WIDTH = 480;
const HEIGHT = 384;

let renderer: WebGLRenderer | null = null;
let scene: Scene | null = null;
const camera = new PerspectiveCamera(30, WIDTH / HEIGHT, 0.01, 100);
const results = new Map<string, Promise<string>>();
let queue: Promise<unknown> = Promise.resolve();

/**
 * A still picture of a model, for product cards. One hidden renderer draws
 * every card in turn, so a long marketplace never runs out of WebGL contexts.
 */
export function snapshot(url: string, size: Dimensions): Promise<string> {
    const key = `${url}|${size.length}|${size.width}|${size.height}`;
    const existing = results.get(key);

    if (existing) {
        return existing;
    }

    const job = queue.then(async () => {
        if (!renderer || !scene) {
            renderer = new WebGLRenderer({
                antialias: true,
                alpha: true,
                preserveDrawingBuffer: true,
            });
            renderer.setClearColor(0x000000, 0);
            renderer.setSize(WIDTH, HEIGHT);
            renderer.outputColorSpace = SRGBColorSpace;
            renderer.toneMapping = ACESFilmicToneMapping;
            scene = stageScene();
            // Transparent, so the page decides the plain backdrop behind the piece.
            scene.background = null;
            addLights(scene, renderer);
        }

        const { object } = fitModel(await loadModel(url), size);
        scene.add(object);
        frame(camera, object, undefined, 1.2);
        renderer.render(scene, camera);
        const image = renderer.domElement.toDataURL('image/webp', 0.85);
        scene.remove(object);

        return image;
    });

    queue = job.catch(() => undefined);
    results.set(key, job);
    job.catch(() => results.delete(key));

    return job;
}
