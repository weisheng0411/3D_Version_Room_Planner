import {
    ACESFilmicToneMapping,
    Box3,
    BoxGeometry,
    BufferGeometry,
    Color,
    DoubleSide,
    EdgesGeometry,
    Float32BufferAttribute,
    Group,
    LineBasicMaterial,
    LineSegments,
    MathUtils,
    Mesh,
    MeshBasicMaterial,
    MeshStandardMaterial,
    PCFShadowMap,
    PerspectiveCamera,
    Plane,
    Raycaster,
    SRGBColorSpace,
    Vector2,
    Vector3,
    WebGLRenderer,
} from 'three';
import type { DirectionalLight, Object3D, Scene } from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import { clampInside, halfExtents, restingHeight } from '@/lib/three/collision';
import type { Placement, RoomBounds } from '@/lib/three/collision';
import { fitModel, placeRoom } from '@/lib/three/fit-model';
import type { Dimensions } from '@/lib/three/fit-model';
import { describeLoadError, loadModel } from '@/lib/three/load-model';
import {
    floorMaterial,
    openingModel,
    stripedWallMaterial,
} from '@/lib/three/room-look';
import { addLights, stageScene } from '@/lib/three/stage';
import {
    blockedRects,
    cellRect,
    floorRects,
    gridSize,
    isFloor,
    wallForOpening,
    wallSegments,
} from '@/lib/floor-plan';
import type { Rect } from '@/lib/floor-plan';
import type { FloorPlan, RoomOpening, RoomStyle } from '@/types';

/** The box face of each wall that looks into the room, and whether its texture runs against the wall's axis. */
const INSIDE_FACE: Record<
    RoomOpening['wall'],
    { face: number; mirrored: boolean }
> = {
    left: { face: 0, mirrored: true },
    right: { face: 1, mirrored: false },
    back: { face: 4, mirrored: false },
    front: { face: 5, mirrored: true },
};

/** The side of the room a wall stands on, from the way it faces into the room. */
function sideFacing(inward: { x: number; z: number }): RoomOpening['wall'] {
    if (inward.z !== 0) {
        return inward.z > 0 ? 'back' : 'front';
    }

    return inward.x > 0 ? 'left' : 'right';
}
/** Where a piece stands and how it is sized. Rotation in degrees about Y. */
export type Transform = {
    x: number;
    y: number;
    z: number;
    rotation: number;
    scaleX: number;
    scaleY: number;
    scaleZ: number;
};

export type PieceState = Transform & { key: string; productId: number };

/** A product's model and its stated size, which the model is fitted to. */
export type PieceModel = Dimensions & {
    url: string | null;
    /** A small piece, such as a table lamp, that stands on a desk or table under it. */
    restsOnSurfaces?: boolean;
};

export type RoomSpec =
    | {
          kind: 'dimensions';
          length: number;
          width: number;
          height: number;
          /** Wall colour, floor and openings of a room built from a photo. */
          style?: RoomStyle | null;
          /** The room's shape, for rooms that are not a plain rectangle. */
          plan?: FloorPlan | null;
      }
    | { kind: 'upload'; url: string };

export type RoomInfo = {
    bounds: RoomBounds;
    /** Where there is floor; for uploaded rooms, the whole bounds. */
    floorParts?: Rect[];
    size: Dimensions;
    convertedFromCentimetres: boolean;
};

export type TransformMode = 'translate' | 'rotate' | 'scale';

export type EditorCallbacks = {
    onSelect: (key: string | null) => void;
    /** `done` is true when a drag ends, false while it is under way. */
    onChange: (key: string, transform: Transform, done: boolean) => void;
    onRoom: (room: RoomInfo | null, error?: string) => void;
    onPieceError: (key: string, message: string) => void;
};

export const MIN_SCALE = 0.1;
export const MAX_SCALE = 10;

const BRAND = new Color('#b4532a');
const WARNING = new Color('#d92d20');

/** A unit box standing on the origin, shared by every piece's helpers. */
const unitBox = new BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
const unitEdges = new EdgesGeometry(unitBox);
const hitMaterial = new MeshBasicMaterial({ visible: false });
const placeholderMaterial = new MeshStandardMaterial({
    color: '#d9cdbd',
    transparent: true,
    opacity: 0.55,
});
const brokenMaterial = new MeshStandardMaterial({
    color: '#b9a89a',
    transparent: true,
    opacity: 0.6,
});
const warningFill = new MeshBasicMaterial({
    color: WARNING,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
});
const selectedLine = new LineBasicMaterial({ color: BRAND });
const warningLine = new LineBasicMaterial({ color: WARNING });

type Wall = { mesh: Mesh; point: Vector3; inward: Vector3 };

const close = (a: number, b: number) => Math.abs(a - b) < 1e-6;

/** Degrees in (-180, 180]. */
export function normaliseDegrees(degrees: number): number {
    const value = ((((degrees + 180) % 360) + 360) % 360) - 180;

    return value === -180 ? 180 : value;
}

/**
 * The 3D side of the room editor: the room, the furniture, the camera and
 * the move / rotate / resize handles. React owns the layout state and
 * pushes it in with setPieces; edits made with the handles come back
 * through the callbacks.
 */
export type Piece = {
    key: string;
    productId: number;
    pivot: Group;
    helpers: Group;
    outline: LineSegments;
    warning: Mesh;
    placeholder: Mesh | null;
    restsOnSurfaces: boolean;
};

/** A dragged piece closer than this to a wall snaps flush against it, in metres. */
const WALL_SNAP = 0.12;

export class EditorScene {
    callbacks: EditorCallbacks;
    room: RoomInfo | null = null;

    private readonly host: HTMLElement;
    private readonly renderer: WebGLRenderer;
    private readonly scene: Scene;
    private readonly camera: PerspectiveCamera;
    private readonly orbit: OrbitControls;
    private readonly transform: TransformControls;
    private readonly sun: DirectionalLight;
    private readonly observer: ResizeObserver;
    private readonly raycaster = new Raycaster();
    readonly pieces = new Map<string, Piece>();
    private readonly walls: Wall[] = [];
    private readonly roomGroup = new Group();
    private readonly helpersGroup = new Group();
    private selected: string | null = null;
    private conflicts = new Set<string>();
    private mode: TransformMode = 'translate';
    private ceilingPlane: Plane | null = null;
    private pointerStart = new Vector2();
    /** The piece being dragged across the floor, and where it was grabbed. */
    private drag: {
        key: string;
        offsetX: number;
        offsetZ: number;
        moved: boolean;
    } | null = null;
    private frameId = 0;
    private isDisposed = false;

    constructor(host: HTMLElement, room: RoomSpec, callbacks: EditorCallbacks) {
        this.host = host;
        this.callbacks = callbacks;

        this.renderer = new WebGLRenderer({ antialias: true });
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.outputColorSpace = SRGBColorSpace;
        this.renderer.toneMapping = ACESFilmicToneMapping;
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = PCFShadowMap;
        this.renderer.domElement.className = 'block size-full touch-none';
        this.renderer.domElement.tabIndex = -1;
        host.appendChild(this.renderer.domElement);

        this.scene = stageScene();
        this.scene.background = new Color('#ebe3d7');
        this.sun = addLights(this.scene, this.renderer);
        this.scene.add(this.roomGroup, this.helpersGroup);

        this.camera = new PerspectiveCamera(42, 1, 0.05, 500);
        this.orbit = new OrbitControls(this.camera, this.renderer.domElement);
        this.orbit.enableDamping = true;
        this.orbit.screenSpacePanning = true;
        this.orbit.maxPolarAngle = Math.PI / 2 - 0.03;

        this.transform = new TransformControls(
            this.camera,
            this.renderer.domElement,
        );
        this.transform.setSize(0.85);
        this.transform.setRotationSnap(MathUtils.degToRad(5));
        this.transform.addEventListener('dragging-changed', (event) => {
            this.orbit.enabled = !event.value;

            if (!event.value) {
                this.emitChange(true);
            }
        });
        this.transform.addEventListener('objectChange', () =>
            this.emitChange(false),
        );
        this.scene.add(this.transform.getHelper());
        this.applyMode();

        // Capture on the host, so a press on a piece is seen before the
        // orbit controls on the canvas start turning the view.
        host.addEventListener('pointerdown', this.onPointerDown, true);
        this.renderer.domElement.addEventListener(
            'pointermove',
            this.onPointerMove,
        );
        this.renderer.domElement.addEventListener(
            'pointerup',
            this.onPointerUp,
        );

        this.observer = new ResizeObserver(() => this.resize());
        this.observer.observe(host);
        this.resize();

        if (room.kind === 'dimensions') {
            this.buildDimensionRoom(
                room.length,
                room.width,
                room.height,
                room.style ?? null,
                room.plan ?? null,
            );
        } else {
            this.loadUploadedRoom(room.url);
        }

        this.loop();
    }

    /** Make the scene's furniture match the layout React holds. */
    setPieces(states: PieceState[], models: Map<number, PieceModel>): void {
        const keys = new Set(states.map((state) => state.key));

        for (const [key, piece] of this.pieces) {
            if (!keys.has(key)) {
                if (this.selected === key) {
                    this.select(null);
                }

                this.scene.remove(piece.pivot);
                this.pieces.delete(key);
            }
        }

        for (const state of states) {
            const model = models.get(state.productId);

            if (!model) {
                continue;
            }

            const piece =
                this.pieces.get(state.key) ?? this.createPiece(state, model);
            this.applyTransform(piece.pivot, state);
        }

        this.refreshHighlights();
    }

    select(key: string | null): void {
        this.selected = key && this.pieces.has(key) ? key : null;
        const piece = this.selected ? this.pieces.get(this.selected) : null;

        this.attachHandle();
        this.refreshHighlights();
    }

    /**
     * Pieces are moved by dragging them, so only turning uses a handle: a
     * ring around the selected piece.
     */
    private attachHandle(): void {
        const piece = this.selected ? this.pieces.get(this.selected) : null;

        if (piece && this.mode === 'rotate') {
            this.transform.attach(piece.pivot);
        } else {
            this.transform.detach();
        }
    }

    /**
     * Move the selected piece a step in the direction of the screen: up is
     * away from the viewer, right is to the viewer's right, along the
     * room's walls.
     */
    nudge(right: number, up: number): void {
        const piece = this.selected ? this.pieces.get(this.selected) : null;

        if (!piece) {
            return;
        }

        const forward = new Vector3();
        this.camera.getWorldDirection(forward);
        const alongX = Math.abs(forward.x) > Math.abs(forward.z);
        const ahead = alongX
            ? new Vector3(Math.sign(forward.x), 0, 0)
            : new Vector3(0, 0, Math.sign(forward.z));
        const side = new Vector3(-ahead.z, 0, ahead.x);
        piece.pivot.position.addScaledVector(ahead, up);
        piece.pivot.position.addScaledVector(side, right);
        this.emitChange(true);
    }

    /** Turn the selected piece by some degrees; positive is anticlockwise from above. */
    turnBy(degrees: number): void {
        const piece = this.selected ? this.pieces.get(this.selected) : null;

        if (!piece) {
            return;
        }

        piece.pivot.rotation.set(
            0,
            this.angleOf(piece.pivot) + MathUtils.degToRad(degrees),
            0,
        );
        this.emitChange(true);
    }

    setConflicts(keys: Set<string>): void {
        this.conflicts = keys;
        this.refreshHighlights();
    }

    setMode(mode: TransformMode): void {
        this.mode = mode;
        this.applyMode();
    }

    /** Clip everything above the ceiling so an uploaded room is open from above. */
    setCeilingHidden(isHidden: boolean): void {
        this.renderer.clippingPlanes =
            isHidden && this.ceilingPlane ? [this.ceilingPlane] : [];
    }

    /** The point on the floor under the pointer, or null off the floor. */
    floorPointAt(
        clientX: number,
        clientY: number,
    ): { x: number; z: number } | null {
        const rect = this.renderer.domElement.getBoundingClientRect();
        const pointer = new Vector2(
            ((clientX - rect.left) / rect.width) * 2 - 1,
            -((clientY - rect.top) / rect.height) * 2 + 1,
        );
        this.raycaster.setFromCamera(pointer, this.camera);
        const floor = new Plane(
            new Vector3(0, 1, 0),
            -(this.room?.bounds.floor ?? 0),
        );
        const hit = this.raycaster.ray.intersectPlane(floor, new Vector3());

        return hit ? { x: hit.x, z: hit.z } : null;
    }

    /**
     * Where a piece put down under the pointer would stand on the floor
     * plan. A small piece, such as a table lamp, aimed at the top of a desk
     * or table goes there; anything else, or a pointer off any top, goes to
     * the floor point under the pointer, which lies behind a raised top.
     */
    placePointAt(
        clientX: number,
        clientY: number,
        onSurfaces: boolean,
        ignoreKey: string | null = null,
    ): { x: number; z: number } | null {
        if (onSurfaces) {
            const top = this.surfacePointAt(clientX, clientY, ignoreKey);

            if (top) {
                return top;
            }
        }

        return this.floorPointAt(clientX, clientY);
    }

    /** The point on the top of a piece under the pointer that small pieces can stand on. */
    private surfacePointAt(
        clientX: number,
        clientY: number,
        ignoreKey: string | null,
    ): { x: number; z: number } | null {
        const rect = this.renderer.domElement.getBoundingClientRect();
        const pointer = new Vector2(
            ((clientX - rect.left) / rect.width) * 2 - 1,
            -((clientY - rect.top) / rect.height) * 2 + 1,
        );
        this.raycaster.setFromCamera(pointer, this.camera);
        const targets = [...this.pieces.values()]
            .filter(
                (piece) => piece.key !== ignoreKey && !piece.restsOnSurfaces,
            )
            .map((piece) => piece.helpers.children[0]);
        const hit = this.raycaster.intersectObjects(targets, false)[0];
        const facing = hit?.face?.normal
            .clone()
            .transformDirection(hit.object.matrixWorld);

        return hit && facing && facing.y > 0.5
            ? { x: hit.point.x, z: hit.point.z }
            : null;
    }

    /** Three-quarter view of the whole room. */
    frameRoom(): void {
        const size = this.room?.size ?? { length: 5, width: 4, height: 2.7 };
        const span = Math.max(size.length, size.width);
        const distance = span * 1.15 + 1.5;
        this.orbit.target.set(0, size.height * 0.2, 0);
        this.camera.position.set(
            distance * 0.55,
            distance * 0.8,
            distance * 0.85,
        );
        this.orbit.maxDistance = distance * 4;
        this.orbit.update();
    }

    /**
     * Turn the view onto one piece: the camera keeps its angle and distance
     * and moves with the orbit target to the piece's centre.
     */
    focusPiece(key: string): void {
        const piece = this.pieces.get(key);

        if (!piece) {
            return;
        }

        const centre = new Box3()
            .setFromObject(piece.pivot)
            .getCenter(new Vector3());
        const offset = centre.sub(this.orbit.target);
        this.orbit.target.add(offset);
        this.camera.position.add(offset);
        this.orbit.update();
    }

    /** Straight down onto the floor plan. */
    topView(): void {
        const size = this.room?.size ?? { length: 5, width: 4, height: 2.7 };
        const span = Math.max(size.length, size.width);
        this.orbit.target.set(0, 0, 0);
        this.camera.position.set(0, span * 1.35 + 2, 0.001);
        this.orbit.update();
    }

    /** A JPEG of the room without handles or outlines, for project cards. */
    snapshot(width = 800, height = 600): string {
        const gizmo = this.transform.getHelper();
        const wasVisible = gizmo.visible;
        gizmo.visible = false;
        this.pieces.forEach((piece) => (piece.helpers.visible = false));
        this.renderer.render(this.scene, this.camera);

        const source = this.renderer.domElement;
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext('2d');

        if (context) {
            const scale = Math.max(
                width / source.width,
                height / source.height,
            );
            const drawWidth = source.width * scale;
            const drawHeight = source.height * scale;
            context.drawImage(
                source,
                (width - drawWidth) / 2,
                (height - drawHeight) / 2,
                drawWidth,
                drawHeight,
            );
        }

        gizmo.visible = wasVisible;
        this.pieces.forEach((piece) => (piece.helpers.visible = true));

        return canvas.toDataURL('image/jpeg', 0.82);
    }

    dispose(): void {
        this.isDisposed = true;
        cancelAnimationFrame(this.frameId);
        this.observer.disconnect();
        this.host.removeEventListener('pointerdown', this.onPointerDown, true);
        this.renderer.domElement.removeEventListener(
            'pointermove',
            this.onPointerMove,
        );
        this.renderer.domElement.removeEventListener(
            'pointerup',
            this.onPointerUp,
        );
        this.transform.detach();
        this.transform.dispose();
        this.orbit.dispose();
        this.renderer.dispose();
        this.renderer.forceContextLoss();
        this.renderer.domElement.remove();
    }

    private loop = (): void => {
        this.orbit.update();
        this.updateWalls();
        this.renderer.render(this.scene, this.camera);
        this.frameId = requestAnimationFrame(this.loop);
    };

    private resize(): void {
        const { clientWidth, clientHeight } = this.host;
        this.renderer.setSize(clientWidth, Math.max(clientHeight, 1), false);
        this.camera.aspect = clientWidth / Math.max(clientHeight, 1);
        this.camera.updateProjectionMatrix();
    }

    private applyMode(): void {
        const transform = this.transform;
        this.attachHandle();
        transform.setMode(this.mode);
        transform.setSpace(this.mode === 'translate' ? 'world' : 'local');
        const isMove = this.mode === 'translate';
        const isRotate = this.mode === 'rotate';
        transform.showX = !isRotate;
        transform.showZ = !isRotate;
        transform.showY = !isMove;
        transform.showXY = !isMove && !isRotate;
        transform.showYZ = !isMove && !isRotate;
        transform.showXZ = !isRotate;
        transform.showE = false;
        transform.showXYZE = false;
    }

    /**
     * Rooms built from a photo show their real floor, so the planning grid
     * would only clutter it; other rooms get the grid.
     */
    private setRoom(info: RoomInfo, withGrid = true): void {
        this.room = info;
        const span = Math.max(info.size.length, info.size.width);
        const shadow = this.sun.shadow.camera;
        shadow.left = -span;
        shadow.right = span;
        shadow.top = span;
        shadow.bottom = -span;
        shadow.far = span * 6 + 20;
        shadow.updateProjectionMatrix();
        this.sun.position.set(span * 0.6, span * 1.6 + 4, span * 0.9);
        this.ceilingPlane = new Plane(
            new Vector3(0, -1, 0),
            info.bounds.ceiling - 0.03,
        );
        if (withGrid) {
            this.roomGroup.add(
                this.floorGrid(
                    info.floorParts ?? [info.bounds],
                    info.bounds.floor + 0.003,
                ),
            );
        }

        this.frameRoom();
        this.callbacks.onRoom(info);
    }

    private buildDimensionRoom(
        length: number,
        width: number,
        height: number,
        style: RoomStyle | null,
        plan: FloorPlan | null,
    ) {
        const floorParts = floorRects(plan, length, width);
        const floor = new Mesh(
            floorGeometry(floorParts, length, width),
            style
                ? floorMaterial(style.floor, length, width)
                : new MeshStandardMaterial({
                      color: '#e4d6c3',
                      roughness: 0.85,
                  }),
        );
        floor.rotation.x = -Math.PI / 2;
        floor.receiveShadow = true;
        this.roomGroup.add(floor);

        const thickness = 0.12;
        const { columns, rows } = gridSize(length, width);
        // Whether a point just off a wall's end is floor: there the walls
        // meet in an inside corner, so the wall must not reach past its end.
        const floorAt = (x: number, z: number) => {
            if (!plan) {
                return Math.abs(x) < length / 2 && Math.abs(z) < width / 2;
            }

            for (let row = 0; row < rows; row++) {
                for (let column = 0; column < columns; column++) {
                    const cell = cellRect(row, column, length, width);

                    if (
                        x > cell.minX &&
                        x < cell.maxX &&
                        z > cell.minZ &&
                        z < cell.maxZ
                    ) {
                        return isFloor(plan, row, column);
                    }
                }
            }

            return false;
        };
        const walls = wallSegments(plan, length, width);
        const meshes = new Map<(typeof walls)[number], Mesh>();

        for (const wall of walls) {
            const probe = 0.01;
            const inside = (along: number) =>
                wall.axis === 'x'
                    ? floorAt(along, wall.at + wall.inward.z * probe)
                    : floorAt(wall.at + wall.inward.x * probe, along);
            const reachFrom = inside(wall.from - probe) ? 0 : thickness;
            const reachTo = inside(wall.to + probe) ? 0 : thickness;
            const from = wall.from - reachFrom;
            const to = wall.to + reachTo;
            const span = to - from;
            const mid = (from + to) / 2;
            const behind = thickness / 2;
            // Each side of the room has its own colour, as walls in a photo
            // often differ, and its stripes, placed along this stretch.
            const side = sideFacing(wall.inward);
            const colour =
                style?.wall_colours?.[side] ?? style?.wall_colour ?? '#f7f2ea';
            const plain = new MeshStandardMaterial({
                color: colour,
                roughness: 0.95,
                side: DoubleSide,
            });
            const stripes = (style?.wall_stripes ?? [])
                .filter((stripe) => stripe.wall === side)
                .map((stripe) => ({ ...stripe, offset: stripe.offset - mid }));
            // Box faces are +x, -x, +y, -y, +z, -z; stripes go on the face
            // inside the room. Two of those faces run their texture
            // against the wall's axis, so theirs is mirrored.
            const inner = INSIDE_FACE[side];
            const materials = Array.from({ length: 6 }, (_, face) =>
                face === inner.face && stripes.length > 0
                    ? stripedWallMaterial(
                          colour,
                          stripes,
                          span,
                          height,
                          inner.mirrored,
                      )
                    : plain,
            );
            const mesh = new Mesh(
                wall.axis === 'x'
                    ? new BoxGeometry(span, height, thickness)
                    : new BoxGeometry(thickness, height, span),
                materials,
            );
            mesh.position.set(
                wall.axis === 'x' ? mid : wall.at - wall.inward.x * behind,
                height / 2,
                wall.axis === 'x' ? wall.at - wall.inward.z * behind : mid,
            );
            mesh.receiveShadow = true;
            this.roomGroup.add(mesh);
            meshes.set(wall, mesh);
            this.walls.push({
                mesh,
                point: mesh.position.clone(),
                inward: new Vector3(wall.inward.x, 0, wall.inward.z),
            });
        }

        // Windows and doors sit just inside their wall and hide with it.
        for (const opening of style?.openings ?? []) {
            const wall = wallForOpening(walls, opening.wall, opening.offset);
            const mesh = wall ? meshes.get(wall) : undefined;

            if (!wall || !mesh || wall.to - wall.from < opening.width) {
                continue;
            }

            const wallMid = mesh.position[wall.axis];
            const reach = (wall.to - wall.from) / 2 - opening.width / 2;
            const centre = MathUtils.clamp(
                opening.offset,
                (wall.from + wall.to) / 2 - reach,
                (wall.from + wall.to) / 2 + reach,
            );
            const along = centre - wallMid;
            const model = openingModel(opening);
            const inset = thickness / 2 + 0.004;
            const centreY = opening.bottom + opening.height / 2 - height / 2;
            model.position.set(
                wall.axis === 'x' ? along : wall.inward.x * inset,
                centreY,
                wall.axis === 'x' ? wall.inward.z * inset : along,
            );
            model.rotation.y = Math.atan2(wall.inward.x, wall.inward.z);
            mesh.add(model);
        }

        this.setRoom(
            {
                bounds: {
                    minX: -length / 2,
                    maxX: length / 2,
                    minZ: -width / 2,
                    maxZ: width / 2,
                    floor: 0,
                    ceiling: height,
                    blocked: blockedRects(plan, length, width),
                },
                size: { length, width, height },
                convertedFromCentimetres: false,
                floorParts,
            },
            style === null,
        );
    }

    private loadUploadedRoom(url: string): void {
        loadModel(url)
            .then((model) => {
                if (this.isDisposed) {
                    return;
                }

                const placed = placeRoom(model);
                placed.object.traverse((child) => {
                    if ((child as Mesh).isMesh) {
                        child.receiveShadow = true;
                    }
                });
                this.roomGroup.add(placed.object);
                const { length, width, height } = placed.size;
                this.setRoom({
                    bounds: {
                        minX: -length / 2,
                        maxX: length / 2,
                        minZ: -width / 2,
                        maxZ: width / 2,
                        floor: 0,
                        ceiling: height,
                    },
                    size: placed.size,
                    convertedFromCentimetres: placed.convertedFromCentimetres,
                });
                this.setCeilingHidden(true);
            })
            .catch((error: unknown) => {
                if (!this.isDisposed) {
                    this.callbacks.onRoom(null, describeLoadError(error));
                }
            });
    }

    /** Half-metre grid over the floor, a little darker every metre. */
    private floorGrid(parts: Rect[], y: number): Group {
        const group = new Group();
        const minor: number[] = [];
        const major: number[] = [];
        const step = 0.5;

        for (const part of parts) {
            for (
                let x = Math.ceil(part.minX / step) * step;
                x <= part.maxX + 1e-6;
                x += step
            ) {
                (close(x % 1, 0) ? major : minor).push(
                    x,
                    y,
                    part.minZ,
                    x,
                    y,
                    part.maxZ,
                );
            }

            for (
                let z = Math.ceil(part.minZ / step) * step;
                z <= part.maxZ + 1e-6;
                z += step
            ) {
                (close(z % 1, 0) ? major : minor).push(
                    part.minX,
                    y,
                    z,
                    part.maxX,
                    y,
                    z,
                );
            }
        }

        const lines = (points: number[], opacity: number) => {
            const geometry = new BufferGeometry();
            geometry.setAttribute(
                'position',
                new Float32BufferAttribute(points, 3),
            );

            return new LineSegments(
                geometry,
                new LineBasicMaterial({
                    color: '#5c4a3d',
                    transparent: true,
                    opacity,
                    depthWrite: false,
                }),
            );
        };

        group.add(lines(minor, 0.1), lines(major, 0.22));

        return group;
    }

    /** Hide a wall when the camera is behind it, so the room stays open. */
    private updateWalls(): void {
        for (const wall of this.walls) {
            const toCamera = this.camera.position.clone().sub(wall.point);
            wall.mesh.visible = toCamera.dot(wall.inward) > 0;
        }
    }

    private createPiece(state: PieceState, model: PieceModel): Piece {
        const pivot = new Group();
        pivot.userData.key = state.key;

        const size = (object: Object3D, grow = 1) =>
            object.scale.set(
                model.length * grow,
                model.height * grow,
                model.width * grow,
            );

        const helpers = new Group();
        const hit = new Mesh(unitBox, hitMaterial);
        hit.userData.key = state.key;
        size(hit);
        const outline = new LineSegments(unitEdges, selectedLine);
        size(outline, 1.01);
        const warning = new Mesh(unitBox, warningFill);
        size(warning, 1.01);
        warning.renderOrder = 2;
        helpers.add(hit, outline, warning);

        const placeholder = new Mesh(unitBox, placeholderMaterial);
        size(placeholder);
        pivot.add(helpers, placeholder);

        const piece: Piece = {
            key: state.key,
            productId: state.productId,
            pivot,
            helpers,
            outline,
            warning,
            placeholder,
            restsOnSurfaces: model.restsOnSurfaces ?? false,
        };
        this.pieces.set(state.key, piece);
        this.scene.add(pivot);

        if (model.url) {
            loadModel(model.url)
                .then((loaded) => {
                    if (this.isDisposed || !this.pieces.has(state.key)) {
                        return;
                    }

                    const fit = fitModel(loaded, model);
                    fit.object.traverse((child) => {
                        if ((child as Mesh).isMesh) {
                            child.castShadow = true;
                            child.receiveShadow = true;
                        }
                    });
                    pivot.add(fit.object);

                    if (piece.placeholder) {
                        pivot.remove(piece.placeholder);
                        piece.placeholder = null;
                    }
                })
                .catch((error: unknown) => {
                    if (piece.placeholder) {
                        piece.placeholder.material = brokenMaterial;
                    }

                    this.callbacks.onPieceError(
                        state.key,
                        describeLoadError(error),
                    );
                });
        }

        return piece;
    }

    private applyTransform(pivot: Group, state: Transform): void {
        const angle = MathUtils.degToRad(state.rotation);

        if (
            !close(pivot.position.x, state.x) ||
            !close(pivot.position.y, state.y) ||
            !close(pivot.position.z, state.z)
        ) {
            pivot.position.set(state.x, state.y, state.z);
        }

        if (!close(this.angleOf(pivot), angle) || !close(pivot.rotation.x, 0)) {
            pivot.rotation.set(0, angle, 0);
        }

        if (
            !close(pivot.scale.x, state.scaleX) ||
            !close(pivot.scale.y, state.scaleY) ||
            !close(pivot.scale.z, state.scaleZ)
        ) {
            pivot.scale.set(state.scaleX, state.scaleY, state.scaleZ);
        }
    }

    /** The turn about Y, read from the quaternion so it survives ±180°. */
    private angleOf(pivot: Group): number {
        const facing = new Vector3(1, 0, 0).applyQuaternion(pivot.quaternion);

        return Math.atan2(-facing.z, facing.x);
    }

    /**
     * Read the handle's edit, keep the piece inside the walls and above the
     * floor, and report it.
     */
    public emitChange(done: boolean, snapToWalls = false): void {
        const key = this.selected;
        const piece = key ? this.pieces.get(key) : null;

        if (!key || !piece) {
            return;
        }

        const pivot = piece.pivot;
        const clampScale = (value: number) =>
            MathUtils.clamp(Math.abs(value), MIN_SCALE, MAX_SCALE);
        let next: Transform = {
            x: pivot.position.x,
            y: pivot.position.y,
            z: pivot.position.z,
            rotation: normaliseDegrees(MathUtils.radToDeg(this.angleOf(pivot))),
            scaleX: clampScale(pivot.scale.x),
            scaleY: clampScale(pivot.scale.y),
            scaleZ: clampScale(pivot.scale.z),
        };

        const hit = piece.helpers.children[0];

        if (this.room) {
            const clamped = clampInside(
                {
                    x: next.x,
                    y: next.y,
                    z: next.z,
                    rotation: next.rotation,
                    length: hit.scale.x * next.scaleX,
                    width: hit.scale.z * next.scaleZ,
                    height: hit.scale.y * next.scaleY,
                },
                this.room.bounds,
            );
            next = { ...next, x: clamped.x, y: clamped.y, z: clamped.z };

            // A table lamp moved over a desk stands on it, and back on the
            // floor when moved off.
            if (piece.restsOnSurfaces) {
                next.y = restingHeight(
                    clamped,
                    [...this.pieces.values()]
                        .filter(
                            (other) =>
                                other !== piece && !other.restsOnSurfaces,
                        )
                        .map((other) => this.placementOf(other)),
                    this.room.bounds,
                );
            }

            if (snapToWalls) {
                const bounds = this.room.bounds;
                const half = halfExtents({
                    ...clamped,
                    length: hit.scale.x * next.scaleX,
                    width: hit.scale.z * next.scaleZ,
                });
                const snap = (value: number, min: number, max: number) =>
                    value - min < WALL_SNAP
                        ? min
                        : max - value < WALL_SNAP
                          ? max
                          : value;
                next.x = snap(
                    next.x,
                    bounds.minX + half.x,
                    bounds.maxX - half.x,
                );
                next.z = snap(
                    next.z,
                    bounds.minZ + half.z,
                    bounds.maxZ - half.z,
                );
            }
        }

        this.applyTransform(pivot, next);
        this.callbacks.onChange(key, next, done);
    }

    /** Where a piece stands and how much room it takes up, in metres. */
    private placementOf(piece: Piece): Placement {
        const hit = piece.helpers.children[0];

        return {
            x: piece.pivot.position.x,
            y: piece.pivot.position.y,
            z: piece.pivot.position.z,
            rotation: MathUtils.radToDeg(this.angleOf(piece.pivot)),
            length: hit.scale.x * piece.pivot.scale.x,
            width: hit.scale.z * piece.pivot.scale.z,
            height: hit.scale.y * piece.pivot.scale.y,
        };
    }

    private refreshHighlights(): void {
        for (const [key, piece] of this.pieces) {
            const isSelected = key === this.selected;
            const hasConflict = this.conflicts.has(key);
            piece.outline.visible = isSelected || hasConflict;
            piece.outline.material = isSelected ? selectedLine : warningLine;
            piece.warning.visible = hasConflict;
        }
    }

    /** The piece under the pointer, by key. */
    private pieceAt(clientX: number, clientY: number): string | null {
        const rect = this.renderer.domElement.getBoundingClientRect();
        const pointer = new Vector2(
            ((clientX - rect.left) / rect.width) * 2 - 1,
            -((clientY - rect.top) / rect.height) * 2 + 1,
        );
        this.raycaster.setFromCamera(pointer, this.camera);
        const targets = [...this.pieces.values()].map(
            (piece) => piece.helpers.children[0],
        );
        const hit = this.raycaster.intersectObjects(targets, false)[0];

        return (hit?.object.userData.key as string | undefined) ?? null;
    }

    /** Pressing on a piece in move mode picks it up to drag it across the floor. */
    private onPointerDown = (event: PointerEvent): void => {
        this.pointerStart.set(event.clientX, event.clientY);

        if (
            event.target !== this.renderer.domElement ||
            event.button !== 0 ||
            this.mode !== 'translate'
        ) {
            return;
        }

        const key = this.pieceAt(event.clientX, event.clientY);
        const piece = key ? this.pieces.get(key) : null;
        const floor = this.dragPointAt(event, piece ?? null);

        if (!key || !piece || !floor) {
            return;
        }

        if (this.selected !== key) {
            this.select(key);
            this.callbacks.onSelect(key);
        }

        this.drag = {
            key,
            offsetX: piece.pivot.position.x - floor.x,
            offsetZ: piece.pivot.position.z - floor.z,
            moved: false,
        };
        this.orbit.enabled = false;
        this.renderer.domElement.setPointerCapture(event.pointerId);
        this.renderer.domElement.style.cursor = 'grabbing';
    };

    private onPointerMove = (event: PointerEvent): void => {
        if (!this.drag) {
            const isOverPiece =
                this.mode === 'translate' &&
                event.buttons === 0 &&
                this.pieceAt(event.clientX, event.clientY) !== null;
            this.renderer.domElement.style.cursor = isOverPiece ? 'grab' : '';

            return;
        }

        const piece = this.pieces.get(this.drag.key);
        const floor = this.dragPointAt(event, piece ?? null);

        if (!piece || !floor) {
            return;
        }

        this.drag.moved = true;
        piece.pivot.position.x = floor.x + this.drag.offsetX;
        piece.pivot.position.z = floor.z + this.drag.offsetZ;
        this.emitChange(false, true);
    };

    /**
     * The point a dragged piece follows. A small piece follows the top of a
     * desk or table under the pointer, so it can be lifted onto it.
     */
    private dragPointAt(
        event: PointerEvent,
        piece: Piece | null,
    ): { x: number; z: number } | null {
        return this.placePointAt(
            event.clientX,
            event.clientY,
            piece?.restsOnSurfaces ?? false,
            piece?.key ?? null,
        );
    }

    /** A click without a drag selects the piece under the pointer. */
    private onPointerUp = (event: PointerEvent): void => {
        if (this.drag) {
            const moved = this.drag.moved;
            this.drag = null;
            this.orbit.enabled = true;
            this.renderer.domElement.style.cursor = 'grab';

            if (this.renderer.domElement.hasPointerCapture(event.pointerId)) {
                this.renderer.domElement.releasePointerCapture(event.pointerId);
            }

            // A press without a move only selects the piece.
            if (moved) {
                this.emitChange(true, true);
            }

            return;
        }

        const moved = this.pointerStart.distanceTo(
            new Vector2(event.clientX, event.clientY),
        );

        if (moved > 4 || this.transform.dragging || this.transform.axis) {
            return;
        }

        const rect = this.renderer.domElement.getBoundingClientRect();
        const pointer = new Vector2(
            ((event.clientX - rect.left) / rect.width) * 2 - 1,
            -((event.clientY - rect.top) / rect.height) * 2 + 1,
        );
        this.raycaster.setFromCamera(pointer, this.camera);
        const targets = [...this.pieces.values()].map(
            (piece) => piece.helpers.children[0],
        );
        const hit = this.raycaster.intersectObjects(targets, false)[0];
        const key = (hit?.object.userData.key as string | undefined) ?? null;
        this.select(key);
        this.callbacks.onSelect(key);
    };
}

/**
 * The floor as flat rectangles, in the plane's own coordinates (it is
 * turned flat afterwards), with texture coordinates over the whole length ×
 * width so the floor pattern runs on unbroken across the parts.
 */
function floorGeometry(
    parts: Rect[],
    length: number,
    width: number,
): BufferGeometry {
    const positions: number[] = [];
    const uvs: number[] = [];
    const normals: number[] = [];
    const indices: number[] = [];

    for (const part of parts) {
        const first = positions.length / 3;
        const corners = [
            [part.minX, part.maxZ],
            [part.maxX, part.maxZ],
            [part.maxX, part.minZ],
            [part.minX, part.minZ],
        ];

        for (const [x, z] of corners) {
            // Turned flat by -90° about X, the plane's +Y becomes the room's -Z.
            positions.push(x, -z, 0);
            normals.push(0, 0, 1);
            uvs.push((x + length / 2) / length, (width / 2 - z) / width);
        }

        indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
    }

    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
    geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);

    return geometry;
}
