import * as THREE from 'three';

export type RoomSceneStyle = 'blueprint' | 'floating' | 'immersive';

type Vec3 = [number, number, number];
type Tone = 'base' | 'soft' | 'dark' | 'accent';

type Part = {
    shape: 'box' | 'cylinder' | 'sphere';
    size: Vec3;
    position: Vec3;
    tone: Tone;
    glows?: boolean;
};

type MountedItem = {
    group: THREE.Group;
    fades: Array<{ material: THREE.Material; opacity: number }>;
};

const ROOM_HALF = 3;
const ROOM_HEIGHT = 2.8;

const box = (size: Vec3, position: Vec3, tone: Tone = 'base'): Part => ({
    shape: 'box',
    size,
    position,
    tone,
});

const cylinder = (
    size: Vec3,
    position: Vec3,
    tone: Tone = 'base',
    glows = false,
): Part => ({ shape: 'cylinder', size, position, tone, glows });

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
        cylinder([0.36, 0.3, 0.36], [2.6, 1.6, 0.7], 'soft', true),
    ],
    [
        cylinder([0.36, 0.4, 0.36], [-2.55, 0.2, 2.5], 'dark'),
        sphere([0.7, 0.7, 0.7], [-2.55, 0.75, 2.5]),
    ],
];

const PALETTES: Record<
    RoomSceneStyle,
    Record<Tone | 'wall' | 'floor', number>
> = {
    blueprint: {
        base: 0x5eead4,
        soft: 0x5eead4,
        dark: 0x5eead4,
        accent: 0x5eead4,
        wall: 0x5eead4,
        floor: 0x5eead4,
    },
    floating: {
        base: 0xf4efe7,
        soft: 0xe4d9c9,
        dark: 0x9a8a78,
        accent: 0xc2410c,
        wall: 0xfbf8f3,
        floor: 0xfbf8f3,
    },
    immersive: {
        base: 0x9c8570,
        soft: 0xd9cbbb,
        dark: 0x2a221c,
        accent: 0xf5b754,
        wall: 0x3d342d,
        floor: 0x1f1915,
    },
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

function createLines(
    points: number[],
    material: THREE.LineBasicMaterial,
): THREE.LineSegments {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
        'position',
        new THREE.Float32BufferAttribute(points, 3),
    );

    return new THREE.LineSegments(geometry, material);
}

function buildItem(parts: Part[], style: RoomSceneStyle): MountedItem {
    const palette = PALETTES[style];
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

        if (style === 'blueprint') {
            const fillOpacity = part.tone === 'accent' ? 0.22 : 0.05;
            const fill = new THREE.MeshBasicMaterial({
                color: palette.accent,
                transparent: true,
                opacity: fillOpacity,
                depthWrite: false,
            });
            const edges = new THREE.LineBasicMaterial({
                color: palette.accent,
                transparent: true,
                opacity: 0.9,
            });

            const mesh = new THREE.Mesh(geometry, fill);
            const outline = new THREE.LineSegments(
                new THREE.EdgesGeometry(geometry, 25),
                edges,
            );
            mesh.position.set(x - centerX, y, z - centerZ);
            outline.position.copy(mesh.position);
            group.add(mesh, outline);
            fades.push(
                { material: fill, opacity: fillOpacity },
                { material: edges, opacity: 0.9 },
            );

            continue;
        }

        const material = new THREE.MeshStandardMaterial({
            color: palette[part.tone],
            roughness: 0.82,
            metalness: 0,
            transparent: style === 'floating',
            emissive:
                part.glows && style === 'immersive' ? palette.accent : 0x000000,
            emissiveIntensity: part.glows ? 1.6 : 0,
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

function buildBlueprintShell(root: THREE.Group): void {
    const accent = PALETTES.blueprint.accent;
    const h = ROOM_HEIGHT;
    const s = ROOM_HALF;

    const grid = new THREE.GridHelper(s * 2, 12, accent, accent);
    const gridMaterial = grid.material as THREE.LineBasicMaterial;
    gridMaterial.transparent = true;
    gridMaterial.opacity = 0.16;
    root.add(grid);

    const strong = new THREE.LineBasicMaterial({
        color: accent,
        transparent: true,
        opacity: 0.75,
    });
    const faint = new THREE.LineBasicMaterial({
        color: accent,
        transparent: true,
        opacity: 0.12,
    });

    root.add(
        createLines(
            [
                // Floor outline
                -s,
                0,
                -s,
                s,
                0,
                -s,
                s,
                0,
                -s,
                s,
                0,
                s,
                s,
                0,
                s,
                -s,
                0,
                s,
                -s,
                0,
                s,
                -s,
                0,
                -s,
                // Back wall
                -s,
                0,
                -s,
                -s,
                h,
                -s,
                s,
                0,
                -s,
                s,
                h,
                -s,
                -s,
                h,
                -s,
                s,
                h,
                -s,
                // Left wall
                -s,
                h,
                -s,
                -s,
                h,
                s,
                -s,
                0,
                s,
                -s,
                h,
                s,
                // Window above the desk
                1,
                1.25,
                -s,
                2.4,
                1.25,
                -s,
                2.4,
                1.25,
                -s,
                2.4,
                2.3,
                -s,
                2.4,
                2.3,
                -s,
                1,
                2.3,
                -s,
                1,
                2.3,
                -s,
                1,
                1.25,
                -s,
                1.7,
                1.25,
                -s,
                1.7,
                2.3,
                -s,
            ],
            strong,
        ),
    );

    const wallGrid: number[] = [];

    for (let step = -s + 1; step < s; step++) {
        wallGrid.push(step, 0, -s, step, h, -s);
        wallGrid.push(-s, 0, step, -s, h, step);
    }

    for (const level of [0.7, 1.4, 2.1]) {
        wallGrid.push(-s, level, -s, s, level, -s);
        wallGrid.push(-s, level, -s, -s, level, s);
    }

    root.add(createLines(wallGrid, faint));
}

function buildFloatingShell(root: THREE.Group): THREE.Mesh {
    const slab = new THREE.Mesh(
        new THREE.BoxGeometry(ROOM_HALF * 2 + 0.4, 0.2, ROOM_HALF * 2 + 0.4),
        new THREE.MeshStandardMaterial({
            color: PALETTES.floating.floor,
            roughness: 0.95,
        }),
    );
    slab.position.y = -0.1;
    slab.receiveShadow = true;
    root.add(slab);

    return slab;
}

function buildImmersiveShell(root: THREE.Group): void {
    const palette = PALETTES.immersive;
    const s = ROOM_HALF;
    const h = ROOM_HEIGHT;
    const wallMaterial = new THREE.MeshStandardMaterial({
        color: palette.wall,
        roughness: 0.95,
    });

    const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(s * 2, s * 2),
        new THREE.MeshStandardMaterial({
            color: palette.floor,
            roughness: 0.7,
        }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;

    const ceiling = new THREE.Mesh(
        new THREE.PlaneGeometry(s * 2, s * 2),
        wallMaterial,
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = h;

    const backWall = new THREE.Mesh(
        new THREE.PlaneGeometry(s * 2, h),
        wallMaterial,
    );
    backWall.position.set(0, h / 2, -s);

    const leftWall = backWall.clone();
    leftWall.rotation.y = Math.PI / 2;
    leftWall.position.set(-s, h / 2, 0);

    const rightWall = backWall.clone();
    rightWall.rotation.y = -Math.PI / 2;
    rightWall.position.set(s, h / 2, 0);

    const windowPane = new THREE.Mesh(
        new THREE.PlaneGeometry(1.4, 1.05),
        new THREE.MeshBasicMaterial({ color: 0xc9d3dc }),
    );
    windowPane.position.set(1.7, 1.78, -s + 0.01);

    const mullion = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, 1.05, 0.02),
        new THREE.MeshStandardMaterial({ color: palette.dark }),
    );
    mullion.position.set(1.7, 1.78, -s + 0.02);

    for (const wall of [floor, backWall, leftWall, rightWall]) {
        wall.receiveShadow = true;
    }

    root.add(
        floor,
        ceiling,
        backWall,
        leftWall,
        rightWall,
        windowPane,
        mullion,
    );
}

function addLights(scene: THREE.Scene, style: RoomSceneStyle): void {
    if (style === 'blueprint') {
        return;
    }

    if (style === 'floating') {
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

        return;
    }

    scene.add(new THREE.HemisphereLight(0xb39a85, 0x2a201a, 2.4));

    const lamp = new THREE.PointLight(PALETTES.immersive.accent, 22, 0, 2);
    lamp.position.set(2.6, 1.55, 0.7);
    lamp.castShadow = true;
    lamp.shadow.mapSize.set(1024, 1024);
    lamp.shadow.bias = -0.002;
    scene.add(lamp);

    const moonlight = new THREE.DirectionalLight(0xc9d3dc, 1.4);
    moonlight.position.set(1.7, 2.2, -6);
    moonlight.target.position.set(0, 0, 1);
    scene.add(moonlight, moonlight.target);
}

const easeOutCubic = (t: number): number => 1 - Math.pow(1 - t, 3);

/**
 * Mount an animated 3D room into the container. Returns a cleanup function.
 */
export function mountRoomScene(
    container: HTMLElement,
    style: RoomSceneStyle,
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

    if (style !== 'blueprint') {
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }

    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const root = new THREE.Group();
    scene.add(root);
    addLights(scene, style);

    let slab: THREE.Mesh | null = null;

    if (style === 'blueprint') {
        buildBlueprintShell(root);
    } else if (style === 'floating') {
        slab = buildFloatingShell(root);
    } else {
        buildImmersiveShell(root);
    }

    const items = FURNITURE.map((parts) => buildItem(parts, style));
    items.forEach((item) => root.add(item.group));

    const orthographic = new THREE.OrthographicCamera();
    const perspective = new THREE.PerspectiveCamera();
    const camera = style === 'blueprint' ? orthographic : perspective;
    const lookTarget =
        style === 'immersive'
            ? new THREE.Vector3(-0.8, 0.85, -1.2)
            : new THREE.Vector3(0, 0.7, 0);
    const cameraRest = new THREE.Vector3();

    const resize = (): void => {
        const width = Math.max(container.clientWidth, 1);
        const height = Math.max(container.clientHeight, 1);
        const aspect = width / height;

        renderer.setSize(width, height, false);

        if (style === 'blueprint') {
            const frustum = Math.max(7.6, 10.5 / aspect);
            orthographic.left = (-frustum * aspect) / 2;
            orthographic.right = (frustum * aspect) / 2;
            orthographic.top = frustum / 2;
            orthographic.bottom = -frustum / 2;
            orthographic.near = 0.1;
            orthographic.far = 100;
            orthographic.position.set(9, 8, 9);
            cameraRest.copy(orthographic.position);
            orthographic.lookAt(lookTarget);
            orthographic.updateProjectionMatrix();
        } else if (style === 'floating') {
            const distance = Math.max(1, 1.25 / aspect);
            perspective.fov = 30;
            perspective.aspect = aspect;
            perspective.near = 0.1;
            perspective.far = 100;
            perspective.position.set(
                9.5 * distance,
                8 * distance,
                9.5 * distance,
            );
            cameraRest.copy(perspective.position);
            perspective.lookAt(lookTarget);
            perspective.updateProjectionMatrix();
        } else {
            perspective.fov = aspect < 1 ? 76 : 62;
            perspective.aspect = aspect;
            perspective.near = 0.05;
            perspective.far = 50;
            perspective.position.set(2.85, 1.95, 2.92);
            cameraRest.copy(perspective.position);
            perspective.lookAt(lookTarget);
            perspective.updateProjectionMatrix();
        }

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

            if (style === 'floating') {
                const bob = reducedMotion
                    ? 0
                    : Math.sin(elapsed * 1.1 + index * 0.9) * 0.05;
                item.group.position.y = 0.16 + (1 - progress) * 1.4 + bob;
                item.group.visible = progress > 0.001;
            } else {
                item.group.scale.y = Math.max(progress, 0.001);
                item.group.visible = progress > 0.001;
            }
        });

        if (slab && !reducedMotion) {
            slab.position.y = -0.1 + Math.sin(elapsed * 0.6) * 0.03;
        }
    };

    const clock = new THREE.Clock();

    const tick = (): void => {
        const elapsed = clock.getElapsedTime();
        smoothed.x += (pointer.x - smoothed.x) * 0.05;
        smoothed.y += (pointer.y - smoothed.y) * 0.05;

        placeItems(elapsed);

        if (style === 'immersive') {
            camera.position.set(
                cameraRest.x + smoothed.x * 0.3,
                cameraRest.y - smoothed.y * 0.15,
                cameraRest.z,
            );
            camera.lookAt(lookTarget);
        } else {
            root.rotation.y = smoothed.x * 0.16;
            root.rotation.x = smoothed.y * 0.05;
        }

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
            if (
                object instanceof THREE.Mesh ||
                object instanceof THREE.LineSegments
            ) {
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
