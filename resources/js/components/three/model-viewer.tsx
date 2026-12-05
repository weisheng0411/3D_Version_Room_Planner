import { LoaderCircle, RotateCcw, TriangleAlert } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
    ACESFilmicToneMapping,
    Box3Helper,
    Box3,
    Color,
    Mesh,
    PCFSoftShadowMap,
    PerspectiveCamera,
    PlaneGeometry,
    ShadowMaterial,
    SRGBColorSpace,
    Vector3,
    WebGLRenderer,
} from 'three';
import type { Object3D, Scene } from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { fitModel, placeRoom } from '@/lib/three/fit-model';
import type { Dimensions, FitResult } from '@/lib/three/fit-model';
import { describeLoadError, loadModel } from '@/lib/three/load-model';
import { addLights, frame, stageScene } from '@/lib/three/stage';
import { cn } from '@/lib/utils';

type Props = {
    url: string | null;
    /** Scale to these real dimensions. Leave out to show the model as authored. */
    size?: Dimensions;
    /** Draw the stated-size box around the model. */
    showBox?: boolean;
    className?: string;
    onFit?: (fit: FitResult | null) => void;
    onError?: (message: string | null) => void;
    /** Show a whole room: centred on its floor, centimetres read as metres. */
    asRoom?: boolean;
    onRoom?: (room: ReturnType<typeof placeRoom> | null) => void;
};

/** What the loading effect hands to the sizing effect. */
type Stage = {
    scene: Scene;
    camera: PerspectiveCamera;
    controls: OrbitControls;
    model: Object3D;
};

/**
 * An interactive look at an original model: drag to turn, scroll or pinch
 * to zoom, right-drag to pan. Geometry, textures and materials are shown
 * exactly as uploaded.
 *
 * The file is loaded once per URL. Changing the stated size only re-fits the
 * loaded model, so typing dimensions never reloads the preview.
 */
export default function ModelViewer({
    url,
    size,
    showBox = false,
    className,
    onFit,
    onError,
    asRoom = false,
    onRoom,
}: Props) {
    const host = useRef<HTMLDivElement>(null);
    const [progress, setProgress] = useState<number | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [stage, setStage] = useState<Stage | null>(null);
    const resetView = useRef<() => void>(() => undefined);
    const callbacks = useRef({ onFit, onError, onRoom });
    callbacks.current = { onFit, onError, onRoom };
    const sizeKey = size ? `${size.length}|${size.width}|${size.height}` : '';

    // Renderer and model: rebuilt only when the file itself changes.
    useEffect(() => {
        const element = host.current;

        if (!element || !url) {
            return;
        }

        const renderer = new WebGLRenderer({ antialias: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.outputColorSpace = SRGBColorSpace;
        renderer.toneMapping = ACESFilmicToneMapping;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = PCFSoftShadowMap;
        element.appendChild(renderer.domElement);
        renderer.domElement.className = 'block size-full touch-none';

        const scene = stageScene();
        scene.background = new Color('#fbf8f3');
        addLights(scene, renderer);
        const camera = new PerspectiveCamera(35, 1, 0.01, 1000);
        const controls = new OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;

        const ground = new Mesh(
            new PlaneGeometry(50, 50),
            new ShadowMaterial({ opacity: 0.18 }),
        );
        ground.rotation.x = -Math.PI / 2;
        ground.receiveShadow = true;
        scene.add(ground);

        const resize = () => {
            const { clientWidth, clientHeight } = element;
            renderer.setSize(clientWidth, clientHeight, false);
            camera.aspect = clientWidth / Math.max(clientHeight, 1);
            camera.updateProjectionMatrix();
        };
        const observer = new ResizeObserver(resize);
        observer.observe(element);
        resize();

        let frameId = 0;
        let isAlive = true;
        const loop = () => {
            controls.update();
            renderer.render(scene, camera);
            frameId = requestAnimationFrame(loop);
        };
        loop();

        setProgress(0);
        setError(null);
        callbacks.current.onError?.(null);

        loadModel(url, setProgress)
            .then((model) => {
                if (!isAlive) {
                    return;
                }

                model.traverse((child) => {
                    if ((child as Mesh).isMesh) {
                        child.castShadow = true;
                        child.receiveShadow = true;
                    }
                });

                setProgress(null);
                setStage({ scene, camera, controls, model });
            })
            .catch((reason: unknown) => {
                if (!isAlive) {
                    return;
                }

                const message = describeLoadError(reason);
                setError(message);
                setProgress(null);
                callbacks.current.onError?.(message);
                callbacks.current.onFit?.(null);
            });

        return () => {
            isAlive = false;
            setStage(null);
            cancelAnimationFrame(frameId);
            observer.disconnect();
            controls.dispose();
            renderer.dispose();
            renderer.forceContextLoss();
            renderer.domElement.remove();
        };
    }, [url]);

    // Place the loaded model at its stated size. Re-runs without reloading.
    const hasFramed = useRef(false);

    useEffect(() => {
        hasFramed.current = false;
    }, [stage]);

    useEffect(() => {
        if (!stage) {
            return;
        }

        const { scene, camera, controls, model } = stage;
        const added: Object3D[] = [];
        let shown: Object3D = model;

        try {
            if (asRoom) {
                const room = placeRoom(model);
                shown = room.object;
                callbacks.current.onRoom?.(room);
            } else if (size) {
                const fit = fitModel(model, size);
                shown = fit.object;
                callbacks.current.onFit?.(fit);
            } else {
                callbacks.current.onFit?.(null);
            }
        } catch (reason) {
            const message = describeLoadError(reason);
            setError(message);
            callbacks.current.onError?.(message);
            callbacks.current.onFit?.(null);

            return;
        }

        scene.add(shown);
        added.push(shown);

        if (size && showBox) {
            const box = new Box3Helper(
                new Box3(
                    new Vector3(-size.length / 2, 0, -size.width / 2),
                    new Vector3(size.length / 2, size.height, size.width / 2),
                ),
                new Color('#b4532a'),
            );
            scene.add(box);
            added.push(box);
        }

        const target = new Vector3();
        resetView.current = () => {
            frame(camera, shown, target);
            controls.target.copy(target);
            controls.update();
            controls.maxDistance = camera.position.distanceTo(target) * 6;
        };

        if (!hasFramed.current) {
            resetView.current();
            hasFramed.current = true;
        }

        return () => {
            for (const object of added) {
                scene.remove(object);
            }

            model.removeFromParent();
        };
        // `size` is compared by value through sizeKey.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [stage, sizeKey, showBox, asRoom]);

    return (
        <div
            className={cn(
                'relative overflow-hidden rounded-[6px] bg-paper ring-1 ring-hairline',
                className,
            )}
        >
            <div
                ref={host}
                className="size-full cursor-grab active:cursor-grabbing"
                role="img"
                aria-label="Interactive 3D preview. Drag to turn, scroll to zoom, right-drag to pan."
            />
            {progress !== null && (
                <div className="absolute inset-0 grid place-items-center bg-paper/80 text-sm text-umber">
                    <span className="grid justify-items-center gap-2">
                        <LoaderCircle
                            className="size-5 animate-spin motion-reduce:animate-none"
                            aria-hidden="true"
                        />
                        Loading model {Math.round(progress * 100)}%
                    </span>
                </div>
            )}
            {error && (
                <div
                    role="alert"
                    className="absolute inset-0 grid place-items-center bg-paper p-6 text-center text-sm text-warning"
                >
                    <span className="grid justify-items-center gap-2">
                        <TriangleAlert className="size-5" aria-hidden="true" />
                        {error}
                    </span>
                </div>
            )}
            {!error && progress === null && url && (
                <button
                    type="button"
                    onClick={() => resetView.current()}
                    className="absolute right-3 bottom-3 inline-flex h-8 items-center gap-1.5 rounded-[6px] bg-paper/90 px-2.5 text-xs text-umber ring-1 ring-hairline backdrop-blur hover:text-espresso"
                >
                    <RotateCcw className="size-3.5" aria-hidden="true" />
                    Reset view
                </button>
            )}
            <p className="pointer-events-none absolute top-3 left-3 rounded-[4px] bg-paper/85 px-2 py-1 font-mono text-[10px] tracking-[0.12em] text-umber uppercase backdrop-blur">
                Drag · Scroll · Right-drag
            </p>
        </div>
    );
}
