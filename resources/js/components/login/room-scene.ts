import * as THREE from 'three';

type Vec3 = [number, number, number];
type Tone = 'base' | 'soft' | 'dark' | 'accent';

type Part = {
    shape: 'box' | 'cylinder' | 'sphere';
    size: Vec3;
    position: Vec3;
    tone: Tone;
};

type MountedItem = {
    group: THREE.Group;
    fades: Array<{ material: THREE.Material; opacity: number }>;
};

const ROOM_HALF = 3;

const box = (size: Vec3, position: Vec3, tone: Tone = 'base'): Part => ({
    shape: 'box',
    size,
    position,
    tone,
});

const cylinder = (size: Vec3, position: Vec3, tone: Tone = 'base'): Part => ({
    shape: 'cylinder',
    size,
    position,
    tone,
});

const sphere = (size: Vec3, position: Vec3, tone: Tone = 'soft'): Part => ({
    shape: 'sphere',
    size,
    position,
    tone,
});

/**
 * Furniture for a small Malaysian bedroom-studio, in metres. Order is the
 * order the pieces appear in.
 */
const FURNITURE: Part[][] = [
    [box([2.6, 0.02, 1.8], [0.5, 0.01, 0.6], 'soft')],
    [
        box([1.6, 0.4, 2], [-1.8, 0.2, -1.9]),
        box([1.6, 0.9, 0.1], [-1.8, 0.45, -2.95], 'dark'),
        box([1.2, 0.12, 0.4], [-1.8, 0.46, -2.6], 'soft'),
        box([1.5, 0.06, 1.2], [-1.8, 0.43, -1.45], 'soft'),
    ],
    [
        box([0.6, 2.1, 1.3], [-2.7, 1.05, 0.7]),
        box([0.02, 1.9, 0.02], [-2.39, 1.05, 0.7], 'dark'),
    ],
    [
        box([1.4, 0.05, 0.65], [1.7, 0.75, -2.6]),
        box([0.05, 0.73, 0.6], [1.03, 0.365, -2.6], 'dark'),
        box([0.05, 0.73, 0.6], [2.37, 0.365, -2.6], 'dark'),
        box([0.5, 0.32, 0.03], [1.7, 1.0, -2.82], 'dark'),
    ],
    [
        box([0.5, 0.06, 0.5], [1.7, 0.46, -1.85], 'accent'),
        box([0.5, 0.5, 0.06], [1.7, 0.74, -1.62], 'accent'),
        cylinder([0.06, 0.43, 0.06], [1.7, 0.215, -1.85], 'dark'),
    ],
    [
        box([2, 0.4, 0.85], [1.1, 0.2, 1.9]),
        box([2, 0.5, 0.2], [1.1, 0.6, 2.27]),
        box([0.2, 0.55, 0.85], [0, 0.275, 1.9]),
        box([0.2, 0.55, 0.85], [2.2, 0.275, 1.9]),
        box([0.85, 0.12, 0.6], [0.65, 0.46, 1.8], 'soft'),
        box([0.85, 0.12, 0.6], [1.55, 0.46, 1.8], 'soft'),
    ],
    [
        cylinder([0.3, 0.03, 0.3], [2.6, 0.015, 0.7], 'dark'),
        cylinder([0.03, 1.5, 0.03], [2.6, 0.78, 0.7], 'dark'),
        cylinder([0.36, 0.3, 0.36], [2.6, 1.6, 0.7], 'soft'),
    ],
    [
        cylinder([0.36, 0.4, 0.36], [-2.55, 0.2, 2.5], 'dark'),
        sphere([0.7, 0.7, 0.7], [-2.55, 0.75, 2.5]),
    ],
];

const PALETTE: Record<Tone | 'floor', number> = {
    base: 0xf4efe7,
    soft: 0xe4d9c9,
    dark: 0x9a8a78,
    accent: 0xc2410c,
    floor: 0xfbf8f3,
};

function createGeometry(part: Part): THREE.BufferGeometry {
    const [width, height, depth] = part.size;

    if (part.shape === 'cylinder') {
        return new THREE.CylinderGeometry(width / 2, width / 2, height, 28);
    }

    if (part.shape === 'sphere') {
        return new THREE.SphereGeometry(width / 2, 28, 18);
    }

    return new THREE.BoxGeometry(width, height, depth);
}

function buildItem(parts: Part[]): MountedItem {
    const group = new THREE.Group();
    const fades: MountedItem['fades'] = [];

    const centerX =
        parts.reduce((sum, part) => sum + part.position[0], 0) / parts.length;
    const centerZ =
        parts.reduce((sum, part) => sum + part.position[2], 0) / parts.length;
    group.position.set(centerX, 0, centerZ);

    for (const part of parts) {
        const geometry = createGeometry(part);
        const [x, y, z] = part.position;

        const material = new THREE.MeshStandardMaterial({
            color: PALETTE[part.tone],
            roughness: 0.82,
            metalness: 0,
            transparent: true,
        });
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.set(x - centerX, y, z - centerZ);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        group.add(mesh);
        fades.push({ material, opacity: 1 });
    }

    return { group, fades };
}

function buildShell(root: THREE.Group): THREE.Mesh {
    const slab = new THREE.Mesh(
        new THREE.BoxGeometry(ROOM_HALF * 2 + 0.4, 0.2, ROOM_HALF * 2 + 0.4),
        new THREE.MeshStandardMaterial({
            color: PALETTE.floor,
            roughness: 0.95,
        }),
    );
    slab.position.y = -0.1;
    slab.receiveShadow = true;
    root.add(slab);

    return slab;
}

function addLights(scene: THREE.Scene): void {
    scene.add(new THREE.HemisphereLight(0xffffff, 0xe9dfd0, 1.6));

    const sun = new THREE.DirectionalLight(0xffffff, 2.2);
    sun.position.set(4, 10, 5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -6;
    sun.shadow.camera.right = 6;
    sun.shadow.camera.top = 6;
    sun.shadow.camera.bottom = -6;
    sun.shadow.bias = -0.0005;
    scene.add(sun);
}

const easeOutCubic = (t: number): number => 1 - Math.pow(1 - t, 3);

/**
 * Mount an animated 3D room into the container. Returns a cleanup function.
 */
export function mountRoomScene(
    container: HTMLElement,
    reducedMotion: boolean,
): () => void {
    let renderer: THREE.WebGLRenderer;

    try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
        return () => {};
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 0);

    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const root = new THREE.Group();
    scene.add(root);
    addLights(scene);

    const slab = buildShell(root);
    const items = FURNITURE.map((parts) => buildItem(parts));
    items.forEach((item) => root.add(item.group));

    const camera = new THREE.PerspectiveCamera();
    const lookTarget = new THREE.Vector3(0, 0.7, 0);

    const resize = (): void => {
        const width = Math.max(container.clientWidth, 1);
        const height = Math.max(container.clientHeight, 1);
        const aspect = width / height;

        renderer.setSize(width, height, false);

        const distance = Math.max(1, 1.25 / aspect);
        camera.fov = 30;
        camera.aspect = aspect;
        camera.near = 0.1;
        camera.far = 100;
        camera.position.set(9.5 * distance, 8 * distance, 9.5 * distance);
        camera.lookAt(lookTarget);
        camera.updateProjectionMatrix();

        if (reducedMotion) {
            renderer.render(scene, camera);
        }
    };

    const pointer = { x: 0, y: 0 };
    const smoothed = { x: 0, y: 0 };

    const onPointerMove = (event: PointerEvent): void => {
        pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
        pointer.y = (event.clientY / window.innerHeight) * 2 - 1;
    };

    const placeItems = (elapsed: number): void => {
        items.forEach((item, index) => {
            const progress = reducedMotion
                ? 1
                : easeOutCubic(
                      Math.min(
                          Math.max((elapsed - 0.35 - index * 0.28) / 0.8, 0),
                          1,
                      ),
                  );

            for (const fade of item.fades) {
                fade.material.opacity = fade.opacity * progress;
            }

            const bob = reducedMotion
                ? 0
                : Math.sin(elapsed * 1.1 + index * 0.9) * 0.05;
            item.group.position.y = 0.16 + (1 - progress) * 1.4 + bob;
            item.group.visible = progress > 0.001;
        });

        if (!reducedMotion) {
            slab.position.y = -0.1 + Math.sin(elapsed * 0.6) * 0.03;
        }
    };

    const clock = new THREE.Clock();

    const tick = (): void => {
        const elapsed = clock.getElapsedTime();
        smoothed.x += (pointer.x - smoothed.x) * 0.05;
        smoothed.y += (pointer.y - smoothed.y) * 0.05;

        placeItems(elapsed);

        root.rotation.y = smoothed.x * 0.16;
        root.rotation.x = smoothed.y * 0.05;

        renderer.render(scene, camera);
    };

    const observer = new ResizeObserver(resize);
    observer.observe(container);
    resize();

    if (reducedMotion) {
        placeItems(0);
        renderer.render(scene, camera);
    } else {
        window.addEventListener('pointermove', onPointerMove);
        renderer.setAnimationLoop(tick);
    }

    return () => {
        renderer.setAnimationLoop(null);
        window.removeEventListener('pointermove', onPointerMove);
        observer.disconnect();

        scene.traverse((object) => {
            if (object instanceof THREE.Mesh) {
                object.geometry.dispose();
                const materials = Array.isArray(object.material)
                    ? object.material
                    : [object.material];
                materials.forEach((material: THREE.Material) =>
                    material.dispose(),
                );
            }
        });

        renderer.dispose();
        renderer.domElement.remove();
    };
}
