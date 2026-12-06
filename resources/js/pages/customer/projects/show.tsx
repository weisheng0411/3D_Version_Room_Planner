import { Head, router } from '@inertiajs/react';
import {
    ArrowDown,
    ChevronDown,
    Move,
    Plus,
    Rotate3d,
    Save,
    Search,
    Sparkles,
    Trash2,
    TriangleAlert,
    Undo2,
    X,
} from 'lucide-react';
import type { DragEvent } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { SiteButton } from '@/components/site/site-button';
import AiDesignDialog from '@/components/studio/ai-design-dialog';
import type {
    DesignChoices,
    SuggestedItem,
} from '@/components/studio/ai-design-dialog';
import CatalogTile, {
    PRODUCT_DRAG_TYPE,
} from '@/components/studio/catalog-tile';
import {
    ConditionBadge,
    SampleBadge,
} from '@/components/studio/product-badges';
import ProductDetailDialog from '@/components/studio/product-detail-dialog';
import BudgetPicker from '@/components/studio/budget-picker';
import ProjectActions from '@/components/studio/project-actions';
import ModelThumbnail from '@/components/three/model-thumbnail';
import { formatMoney } from '@/lib/money';
import { initialPlacement, restingHeight } from '@/lib/three/collision';
import type {
    EditorScene,
    PieceModel,
    PieceState,
    RoomInfo,
} from '@/lib/three/editor-scene';
import { EditorScene as EditorSceneClass } from '@/lib/three/editor-scene';
import { cn } from '@/lib/utils';
import { update as saveBudget } from '@/routes/customer/projects/budget';
import { update as saveLayout } from '@/routes/customer/projects/layout';
import type { DesignProject, Product, ProjectItem } from '@/types';

type Props = {
    project: DesignProject;
    items: ProjectItem[];
    placedProducts: Product[];
    catalog: Product[];
    otherProjects: { id: number; name: string }[];
    designChoices: DesignChoices;
};

/** Quick turns for the selected piece, in degrees. */
const PRESET_ANGLES = [0, 90, 180, 270] as const;

/** Contact closer than 5 mm counts as touching the wall, not passing it; positions are kept to the millimetre. */
const WALL_TOLERANCE = 0.005;
/** How far the arrow keys move a piece, in metres; with Shift, the finer step. */
const NUDGE = 0.05;
const FINE_NUDGE = 0.01;
/** How far Q and E turn a piece, in degrees. */
const TURN_STEP = 15;
/** How many changes can be undone. */
const UNDO_STEPS = 50;

/** The tallest lamp or ornament that is stood on a desk or table rather than the floor, in metres. */
const TABLETOP_HEIGHT = 0.6;

/** Small lamps and ornaments stand on the desk or table they are moved onto. */
function restsOnSurfaces(product: Product): boolean {
    return (
        ['lighting', 'decor'].includes(product.category) &&
        product.height_m <= TABLETOP_HEIGHT
    );
}

/** How many cheaper swaps to suggest when the room is over budget. */
const MAX_ALTERNATIVES = 3;

/** A swap may be at most this much bigger, so it still fits where the piece stands. */
const SWAP_SIZE_TOLERANCE = 1.1;
/** …and at most this much smaller, so it still does the same job (an armchair is not swapped for a stool). */
const SWAP_MIN_SIZE = 0.7;

/** Whether a size is close enough to the current one for a swap. */
function similarSize(size: number, current: number): boolean {
    return (
        size <= current * SWAP_SIZE_TOLERANCE && size >= current * SWAP_MIN_SIZE
    );
}

type Alternative = {
    pieceKey: string;
    current: Product;
    replacement: Product;
    saving: number;
};

/**
 * Cheaper pieces of the same kind and about the same size (length, width
 * and height) for what is in the room, biggest saving first, one per
 * product.
 */
function cheaperAlternatives(
    pieces: PieceState[],
    products: Map<number, Product>,
    catalog: Product[],
): Alternative[] {
    const seen = new Set<number>();
    const alternatives: Alternative[] = [];

    for (const piece of pieces) {
        const current = products.get(piece.productId);

        if (!current || seen.has(current.id)) {
            continue;
        }

        seen.add(current.id);
        const replacement = catalog
            .filter(
                (product) =>
                    product.model_url &&
                    product.category === current.category &&
                    product.price < current.price &&
                    similarSize(product.length_m, current.length_m) &&
                    similarSize(product.width_m, current.width_m) &&
                    similarSize(product.height_m, current.height_m),
            )
            .sort((a, b) => a.price - b.price)[0];

        if (replacement) {
            alternatives.push({
                pieceKey: piece.key,
                current,
                replacement,
                saving: current.price - replacement.price,
            });
        }
    }

    return alternatives
        .sort((a, b) => b.saving - a.saving)
        .slice(0, MAX_ALTERNATIVES);
}

/** Sum of prices of the currently placed pieces. */
function totalPrice(
    items: PieceState[],
    products: Map<number, Product>,
): number {
    return items.reduce((sum, piece) => {
        const product = products.get(piece.productId);

        return sum + (product?.price ?? 0);
    }, 0);
}

export default function ShowProject({
    project,
    items: initialItems,
    placedProducts,
    catalog,
    designChoices,
}: Props) {
    const hostRef = useRef<HTMLDivElement>(null);
    const [scene, setScene] = useState<EditorScene | null>(null);
    const [pieces, setPieces] = useState<PieceState[]>(() =>
        initialItems.map((item) => ({
            key: `item-${item.id}`,
            productId: item.product_id,
            x: item.position_x,
            y: item.position_y,
            z: item.position_z,
            rotation: item.rotation_y,
            scaleX: item.scale_x,
            scaleY: item.scale_y,
            scaleZ: item.scale_z,
        })),
    );
    const [models] = useState(() => {
        const map = new Map<number, PieceModel>();

        for (const product of [...placedProducts, ...catalog]) {
            if (product.model_url) {
                map.set(product.id, {
                    length: product.length_m,
                    width: product.width_m,
                    height: product.height_m,
                    url: product.model_url,
                    restsOnSurfaces: restsOnSurfaces(product),
                });
            }
        }

        return map;
    });
    const [selected, setSelected] = useState<string | null>(null);
    const [conflicts, setConflicts] = useState<Set<string>>(new Set());
    const [mode, setMode] = useState<'translate' | 'rotate'>('translate');
    const [search, setSearch] = useState('');
    const [filterCategory, setFilterCategory] = useState('');
    const [filterCondition, setFilterCondition] = useState<
        'new' | 'second_hand' | ''
    >('');
    const [previewing, setPreviewing] = useState<Product | null>(null);
    const nextPieceId = useRef(0);
    const [roomSize, setRoomSize] = useState<RoomInfo['size'] | null>(null);
    const [designingWithAi, setDesigningWithAi] = useState(false);
    const [dirty, setDirty] = useState(false);
    const [saving, setSaving] = useState(false);
    // Earlier layouts, newest last, so a change can be undone in one step.
    const history = useRef<PieceState[][]>([]);
    const [canUndo, setCanUndo] = useState(false);
    const piecesRef = useRef(pieces);
    piecesRef.current = pieces;
    // The layout when the current drag began; null when nothing is dragged.
    const beforeDrag = useRef<PieceState[] | null>(null);
    const productsMap = useMemo(
        () => new Map([...placedProducts, ...catalog].map((p) => [p.id, p])),
        [placedProducts, catalog],
    );
    const categories = useMemo(
        () => [
            { value: '', label: 'All types' },
            ...new Map(
                catalog.map((p) => [
                    p.category,
                    { value: p.category, label: p.category_label },
                ]),
            ).values(),
        ],
        [catalog],
    );

    useEffect(() => {
        if (!hostRef.current) {
            return;
        }

        const spec =
            project.room_source === 'upload' && project.room_model_url
                ? { kind: 'upload' as const, url: project.room_model_url }
                : {
                      kind: 'dimensions' as const,
                      length: project.room_length_m ?? 4.5,
                      width: project.room_width_m ?? 3.6,
                      height: project.room_height_m ?? 2.7,
                      style: project.room_style,
                      plan: project.floor_plan,
                  };

        const editor = new EditorSceneClass(hostRef.current, spec, {
            onSelect: setSelected,
            onChange: (key, transform, done) => {
                beforeDrag.current ??= piecesRef.current;

                if (done) {
                    remember(beforeDrag.current);
                    beforeDrag.current = null;
                }

                setPieces((current) =>
                    current.map((piece) =>
                        piece.key === key ? { ...piece, ...transform } : piece,
                    ),
                );
                if (done) {
                    setDirty(true);
                }
            },
            onRoom: (room) => setRoomSize(room?.size ?? null),
            onPieceError: (key, message) => {
                console.warn(`Piece ${key} failed to load:`, message);
            },
        });

        setScene(editor);

        return () => {
            editor.dispose();
            setScene(null);
        };
    }, [project.id, project.room_source, project.room_model_url]);

    useEffect(() => {
        scene?.setPieces(pieces, models);
    }, [scene, pieces, models]);

    useEffect(() => {
        scene?.select(selected);
    }, [scene, pieces, selected]);

    useEffect(() => {
        scene?.setConflicts(conflicts);
    }, [scene, conflicts]);

    useEffect(() => {
        scene?.setMode(mode);
    }, [scene, mode]);

    // Pieces that pass a wall, the floor or the ceiling.
    useEffect(() => {
        if (!scene?.room) {
            return;
        }

        const roomBounds = scene.room.bounds;
        const conflictKeys = new Set<string>();

        for (const [key, piece] of scene.pieces) {
            const hit = piece.helpers.children[0];
            const length = hit.scale.x * piece.pivot.scale.x;
            const width = hit.scale.z * piece.pivot.scale.z;
            // The floor a turned piece covers: a piece against a side wall
            // is turned 90°, so its depth, not its length, meets the wall.
            const turn =
                ((pieces.find((state) => state.key === key)?.rotation ?? 0) *
                    Math.PI) /
                180;
            const cos = Math.abs(Math.cos(turn));
            const sin = Math.abs(Math.sin(turn));
            const halfX = (length * cos + width * sin) / 2;
            const halfZ = (length * sin + width * cos) / 2;
            const minX = piece.pivot.position.x - halfX;
            const maxX = piece.pivot.position.x + halfX;
            const minZ = piece.pivot.position.z - halfZ;
            const maxZ = piece.pivot.position.z + halfZ;
            const bottom = piece.pivot.position.y;
            const top =
                piece.pivot.position.y + hit.scale.y * piece.pivot.scale.y;

            if (
                minX < roomBounds.minX - WALL_TOLERANCE ||
                maxX > roomBounds.maxX + WALL_TOLERANCE ||
                minZ < roomBounds.minZ - WALL_TOLERANCE ||
                maxZ > roomBounds.maxZ + WALL_TOLERANCE ||
                bottom < roomBounds.floor - WALL_TOLERANCE ||
                top > roomBounds.ceiling + WALL_TOLERANCE ||
                // In a shaped room, standing where there is no floor.
                (roomBounds.blocked ?? []).some(
                    (rect) =>
                        maxX > rect.minX + WALL_TOLERANCE &&
                        minX < rect.maxX - WALL_TOLERANCE &&
                        maxZ > rect.minZ + WALL_TOLERANCE &&
                        minZ < rect.maxZ - WALL_TOLERANCE,
                )
            ) {
                conflictKeys.add(key);
            }
        }

        setConflicts(conflictKeys);
    }, [scene, pieces]);

    const total = totalPrice(pieces, productsMap);
    const budgetLimit = project.budget_limit;
    const over = budgetLimit !== null && total > budgetLimit;
    const alternatives = over
        ? cheaperAlternatives(pieces, productsMap, catalog)
        : [];
    const [savingBudget, setSavingBudget] = useState(false);

    /** Keep a layout to go back to, before a change is made. */
    function remember(layout: PieceState[]) {
        history.current = [...history.current, layout].slice(-UNDO_STEPS);
        setCanUndo(true);
    }

    /** Go back to the layout before the last change, whatever it was. */
    function undo() {
        const previous = history.current.pop();

        if (!previous) {
            return;
        }

        setCanUndo(history.current.length > 0);
        setPieces(previous);
        setSelected((current) =>
            previous.some((piece) => piece.key === current) ? current : null,
        );
        setDirty(true);
    }

    /** Keep the picked budget range; the unsaved layout stays as it is. */
    function changeBudget(budgetRange: string) {
        setSavingBudget(true);
        router.put(
            saveBudget(project.id).url,
            { budget_range: budgetRange },
            {
                preserveScroll: true,
                preserveState: true,
                only: ['project'],
                onFinish: () => setSavingBudget(false),
            },
        );
    }

    /**
     * Put a cheaper piece where another one stands. It gets a new key, so
     * the scene loads the new model instead of keeping the old one.
     */
    function swapPiece(key: string, productId: number) {
        const newKey = `new-${nextPieceId.current++}`;

        remember(pieces);
        setPieces((current) =>
            current.map((piece) =>
                piece.key === key
                    ? {
                          ...piece,
                          key: newKey,
                          productId,
                          scaleX: 1,
                          scaleY: 1,
                          scaleZ: 1,
                      }
                    : piece,
            ),
        );
        setSelected((current) => (current === key ? newKey : current));
        setDirty(true);
    }

    /**
     * Put a catalogue piece in the room: where it was dropped, or near the
     * middle when added with +. If that spot is taken, the nearest clear
     * spot is used.
     */
    function addFromCatalog(
        product: Product,
        at: { x: number; z: number } | null = null,
    ) {
        const room = scene?.room?.bounds;
        const model = models.get(product.id);

        if (!model || !room) {
            return;
        }

        const key = `new-${nextPieceId.current++}`;
        remember(pieces);
        setPieces((current) => {
            const occupied = current.flatMap((piece) => {
                const size = models.get(piece.productId);

                return size
                    ? [
                          {
                              ...piece,
                              length: size.length * piece.scaleX,
                              width: size.width * piece.scaleZ,
                              height: size.height * piece.scaleY,
                          },
                      ]
                    : [];
            });
            // A table lamp dropped on a desk stands on it.
            const surfaces = occupied.filter(
                (piece) => !models.get(piece.productId)?.restsOnSurfaces,
            );
            const standOn = (spot: { x: number; z: number }) =>
                model.restsOnSurfaces
                    ? restingHeight(
                          { ...model, ...spot, y: room.floor, rotation: 0 },
                          surfaces,
                          room,
                      )
                    : room.floor;
            const placed = initialPlacement(
                {
                    ...model,
                    x: at?.x ?? 0,
                    y: at ? standOn(at) : room.floor,
                    z: at?.z ?? 0,
                    rotation: 0,
                },
                room,
                occupied,
            );
            const { x, z } = placed;
            // Moved to a free spot, it stands on whatever is there instead.
            const y = standOn(placed);

            return [
                ...current,
                {
                    key,
                    productId: product.id,
                    x,
                    y,
                    z,
                    rotation: 0,
                    scaleX: 1,
                    scaleY: 1,
                    scaleZ: 1,
                },
            ];
        });
        setSelected(key);
        setDirty(true);
        setPreviewing(null);
    }

    const [isDropTarget, setIsDropTarget] = useState(false);

    function isProductDrag(event: DragEvent<HTMLElement>): boolean {
        return event.dataTransfer.types.includes(PRODUCT_DRAG_TYPE);
    }

    function dropPiece(event: DragEvent<HTMLElement>) {
        setIsDropTarget(false);

        if (!isProductDrag(event)) {
            return;
        }

        event.preventDefault();
        const product = productsMap.get(
            Number(event.dataTransfer.getData(PRODUCT_DRAG_TYPE)),
        );

        if (product) {
            addFromCatalog(
                product,
                scene?.placePointAt(
                    event.clientX,
                    event.clientY,
                    restsOnSurfaces(product),
                ) ?? null,
            );
        }
    }

    /**
     * Add the pieces of an AI design to the unsaved layout. Pieces already in
     * the room stay; nothing is stored until the customer saves.
     */
    function applyDesign(items: SuggestedItem[]) {
        const added = items
            .filter((item) => models.has(item.product_id))
            .map((item) => ({
                key: `new-${nextPieceId.current++}`,
                productId: item.product_id,
                x: item.x,
                y: item.y,
                z: item.z,
                rotation: item.rotation,
                scaleX: 1,
                scaleY: 1,
                scaleZ: 1,
            }));

        if (added.length === 0) {
            return;
        }

        // The whole plan is one change, so one undo takes it all away.
        remember(pieces);
        setPieces((current) => [...current, ...added]);
        setSelected(null);
        setDirty(true);
    }

    /** Select a piece from the list and turn the view onto it. */
    function goToPiece(key: string) {
        setSelected(key);
        scene?.focusPiece(key);
    }

    function removePiece(key: string) {
        remember(piecesRef.current);
        setPieces((current) => current.filter((p) => p.key !== key));
        setSelected((current) => (current === key ? null : current));
        setDirty(true);
    }

    function turnSelectedTo(degrees: number) {
        if (!selected) {
            return;
        }

        remember(pieces);
        setPieces((current) =>
            current.map((piece) =>
                piece.key === selected
                    ? { ...piece, rotation: degrees }
                    : piece,
            ),
        );
        setDirty(true);
    }

    /** Save the layout. The editor stays open, so the customer can go on. */
    function save() {
        if (!scene || saving) {
            return;
        }

        setSaving(true);

        router.put(
            saveLayout(project.id).url,
            {
                items: pieces.map((piece) => ({
                    product_id: piece.productId,
                    position_x: piece.x,
                    position_y: piece.y,
                    position_z: piece.z,
                    rotation_y: piece.rotation,
                    scale_x: piece.scaleX,
                    scale_y: piece.scaleY,
                    scale_z: piece.scaleZ,
                })),
                conflict_count: conflicts.size,
                thumbnail: scene.snapshot(1200, 900),
            },
            {
                preserveScroll: true,
                preserveState: true,
                onSuccess: () => setDirty(false),
                onFinish: () => setSaving(false),
            },
        );
    }

    // The keyboard handler is registered once, so it reads the latest state through refs.
    const saveRef = useRef(save);
    saveRef.current = save;
    const undoRef = useRef(undo);
    undoRef.current = undo;
    const selectedRef = useRef(selected);
    selectedRef.current = selected;
    const sceneRef = useRef(scene);
    sceneRef.current = scene;

    useEffect(() => {
        const handleBeforeUnload = (event: BeforeUnloadEvent) => {
            if (dirty) {
                event.preventDefault();
                event.returnValue = '';
            }
        };

        window.addEventListener('beforeunload', handleBeforeUnload);

        // Leaving through a link in the app does not unload the page.
        const stopGuarding = router.on('before', (event) => {
            const visit = event.detail.visit;

            if (!dirty || visit.method !== 'get' || visit.prefetch) {
                return;
            }

            return window.confirm(
                'You have unsaved changes. Leave without saving them?',
            );
        });

        return () => {
            window.removeEventListener('beforeunload', handleBeforeUnload);
            stopGuarding();
        };
    }, [dirty]);

    useEffect(() => {
        function handleKey(event: KeyboardEvent) {
            if ((event.metaKey || event.ctrlKey) && event.key === 's') {
                event.preventDefault();
                saveRef.current();
            }

            if (
                (event.metaKey || event.ctrlKey) &&
                !event.shiftKey &&
                event.key.toLowerCase() === 'z' &&
                !document.activeElement?.matches('input, textarea, select')
            ) {
                event.preventDefault();
                undoRef.current();
            }

            if (
                (event.key === 'Delete' || event.key === 'Backspace') &&
                selectedRef.current &&
                !document.activeElement?.matches('input, textarea, select')
            ) {
                removePiece(selectedRef.current);
            }

            // Arrow keys nudge the selected piece (Shift for a finer step); Q and E turn it.
            if (
                !selectedRef.current ||
                event.metaKey ||
                event.ctrlKey ||
                event.altKey ||
                document.activeElement?.matches('input, textarea, select')
            ) {
                return;
            }

            const step = event.shiftKey ? FINE_NUDGE : NUDGE;
            const moves: Record<string, [number, number]> = {
                ArrowUp: [0, step],
                ArrowDown: [0, -step],
                ArrowLeft: [-step, 0],
                ArrowRight: [step, 0],
            };

            if (moves[event.key]) {
                event.preventDefault();
                sceneRef.current?.nudge(...moves[event.key]);
            } else if (event.key.toLowerCase() === 'q') {
                sceneRef.current?.turnBy(TURN_STEP);
            } else if (event.key.toLowerCase() === 'e') {
                sceneRef.current?.turnBy(-TURN_STEP);
            }
        }

        window.addEventListener('keydown', handleKey);

        return () => window.removeEventListener('keydown', handleKey);
    }, []);

    /**
     * Typing a search looks through the whole catalogue: the category and
     * condition filters go back to "all" so they never hide a match.
     * Choosing a filter clears the search, so the two never combine.
     */
    function changeSearch(value: string) {
        setSearch(value);

        if (value.trim() !== '') {
            setFilterCategory('');
            setFilterCondition('');
        }
    }

    const query = search.trim().toLowerCase();
    const filteredCatalog = catalog.filter((product) => {
        if (
            query &&
            ![
                product.name,
                product.brand,
                product.category_label,
                product.condition_label,
            ].some((field) => field?.toLowerCase().includes(query))
        ) {
            return false;
        }
        if (filterCategory && product.category !== filterCategory) {
            return false;
        }
        if (filterCondition && product.condition !== filterCondition) {
            return false;
        }
        return true;
    });

    const selectedPiece = selected
        ? pieces.find((p) => p.key === selected)
        : null;
    const selectedProduct = selectedPiece
        ? productsMap.get(selectedPiece.productId)
        : null;

    return (
        <>
            <Head title={project.name} />
            <div className="grid gap-4 lg:grid-cols-[280px_1fr_320px] lg:gap-4">
                {/* Left: Catalogue */}
                <aside className="grid min-w-0 grid-cols-1 content-start overflow-x-hidden overflow-y-auto rounded-[6px] border border-hairline bg-paper lg:sticky lg:top-[5rem] lg:max-h-[calc(100vh-11rem)]">
                    <div className="sticky top-0 z-10 grid gap-2.5 border-b border-hairline bg-paper/95 p-3 backdrop-blur">
                        <div className="flex items-baseline justify-between gap-3">
                            <h2 className="font-mono text-[11px] tracking-[0.16em] text-umber uppercase">
                                Furniture catalogue
                            </h2>
                            <span className="text-xs text-umber tabular-nums">
                                {filteredCatalog.length}{' '}
                                {filteredCatalog.length === 1
                                    ? 'piece'
                                    : 'pieces'}
                            </span>
                        </div>
                        <div className="relative">
                            <Search
                                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-umber"
                                aria-hidden="true"
                            />
                            <input
                                type="search"
                                value={search}
                                onChange={(event) =>
                                    changeSearch(event.target.value)
                                }
                                placeholder="Search all furniture…"
                                aria-label="Search all furniture by name, brand or type"
                                className="h-9 w-full rounded-[6px] border border-hairline bg-canvas pr-3 pl-9 text-sm placeholder:text-umber/45 focus:border-espresso/60 focus:outline-none"
                            />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                            <CompactSelect
                                label="Category"
                                value={filterCategory}
                                onChange={(value) => {
                                    setFilterCategory(value);
                                    setSearch('');
                                }}
                                options={categories}
                            />
                            <CompactSelect
                                label="Condition"
                                value={filterCondition}
                                onChange={(value) => {
                                    setFilterCondition(
                                        value as 'new' | 'second_hand' | '',
                                    );
                                    setSearch('');
                                }}
                                options={[
                                    { value: '', label: 'New & used' },
                                    { value: 'new', label: 'New' },
                                    {
                                        value: 'second_hand',
                                        label: 'Second-hand',
                                    },
                                ]}
                            />
                        </div>
                    </div>

                    {filteredCatalog.length === 0 ? (
                        <p className="px-3 py-10 text-center text-sm text-umber">
                            {search || filterCategory || filterCondition
                                ? 'No pieces match.'
                                : 'Nothing published yet.'}
                        </p>
                    ) : (
                        <ul className="grid grid-cols-2 gap-x-2.5 gap-y-4 p-3">
                            {filteredCatalog.map((product) => (
                                <li key={product.id} className="min-w-0">
                                    <CatalogTile
                                        product={product}
                                        onPreview={() => setPreviewing(product)}
                                        onAdd={() => addFromCatalog(product)}
                                    />
                                </li>
                            ))}
                        </ul>
                    )}
                </aside>

                {/* Centre: 3D Canvas */}
                <section
                    ref={hostRef}
                    className="relative min-h-[28rem] overflow-hidden rounded-[6px] border border-hairline bg-sand/60 lg:max-h-[calc(100vh-11rem)]"
                    onDragOver={(event) => {
                        if (isProductDrag(event)) {
                            event.preventDefault();
                            event.dataTransfer.dropEffect = 'copy';
                            setIsDropTarget(true);
                        }
                    }}
                    onDragLeave={(event) => {
                        if (
                            !event.currentTarget.contains(
                                event.relatedTarget as Node | null,
                            )
                        ) {
                            setIsDropTarget(false);
                        }
                    }}
                    onDrop={dropPiece}
                >
                    {selected && !isDropTarget && (
                        <p className="pointer-events-none absolute bottom-3 left-1/2 z-10 -translate-x-1/2 rounded-full bg-espresso/80 px-4 py-1.5 text-center text-xs whitespace-nowrap text-paper">
                            {mode === 'translate'
                                ? 'Drag the piece to move it · arrow keys to nudge · Q / E to turn'
                                : 'Drag the ring to turn it · Q / E turns 15°'}
                        </p>
                    )}
                    {isDropTarget && (
                        <div
                            className="pointer-events-none absolute inset-0 z-20 grid place-items-end justify-center rounded-[6px] border-2 border-dashed border-brand bg-brand/[0.06] p-6"
                            aria-hidden="true"
                        >
                            <span className="rounded-full bg-espresso px-4 py-2 text-sm text-paper shadow-sm">
                                Drop to place it here
                            </span>
                        </div>
                    )}
                    <div
                        className="absolute top-3 left-3 z-10 flex flex-wrap gap-1"
                        role="group"
                        aria-label="Handle mode"
                    >
                        <SiteButton
                            variant={mode === 'translate' ? 'primary' : 'light'}
                            scale="md"
                            onClick={() => setMode('translate')}
                            aria-pressed={mode === 'translate'}
                            aria-label="Move"
                            title="Move: drag a piece across the floor"
                        >
                            <Move className="size-4" aria-hidden="true" />
                        </SiteButton>
                        <SiteButton
                            variant={mode === 'rotate' ? 'primary' : 'light'}
                            scale="md"
                            onClick={() => setMode('rotate')}
                            aria-pressed={mode === 'rotate'}
                            aria-label="Free rotate, 0 to 360°"
                            title="Free rotate (0–360°)"
                        >
                            <Rotate3d className="size-4" aria-hidden="true" />
                        </SiteButton>
                    </div>

                    <div
                        className="absolute top-3 right-3 z-10 flex items-center gap-1 rounded-[6px] bg-paper/90 p-1 backdrop-blur"
                        role="group"
                        aria-label="Turn the selected piece to an angle"
                    >
                        {PRESET_ANGLES.map((angle) => (
                            <button
                                key={angle}
                                type="button"
                                onClick={() => turnSelectedTo(angle)}
                                disabled={!selectedPiece}
                                aria-pressed={
                                    selectedPiece
                                        ? Math.round(selectedPiece.rotation) ===
                                          angle
                                        : undefined
                                }
                                title={
                                    selectedPiece
                                        ? `Turn to ${angle}°`
                                        : 'Select a piece first'
                                }
                                className="h-8 min-w-11 rounded-[4px] px-2 font-mono text-xs text-espresso tabular-nums transition-colors hover:bg-espresso/[0.06] disabled:cursor-not-allowed disabled:text-umber/50 disabled:hover:bg-transparent aria-pressed:bg-brand aria-pressed:text-white"
                            >
                                {angle}°
                            </button>
                        ))}
                    </div>

                    <div className="absolute right-3 bottom-3 left-3 z-10 flex justify-center">
                        {conflicts.size > 0 ? (
                            <span className="inline-flex animate-pulse items-center gap-1.5 rounded-[4px] bg-warning px-3 py-1.5 text-xs font-medium text-white">
                                <X className="size-3.5" aria-hidden="true" />
                                {conflicts.size} piece
                                {conflicts.size === 1 ? '' : 's'} need
                                attention: outside the walls
                            </span>
                        ) : (
                            <span className="inline-flex items-center gap-1.5 rounded-[4px] bg-paper/90 px-3 py-1.5 text-xs font-medium text-umber backdrop-blur">
                                {project.room_source === 'upload'
                                    ? project.room_source_label
                                    : `${project.room_length_m} m × ${project.room_width_m} m · ${project.room_height_m} m ceiling`}
                            </span>
                        )}
                    </div>
                </section>

                {/* Right: Project, furniture list and the selected piece */}
                <aside className="grid min-w-0 grid-cols-1 content-start gap-4 overflow-x-hidden overflow-y-auto lg:sticky lg:top-[5rem] lg:max-h-[calc(100vh-11rem)]">
                    <div className="grid min-w-0 gap-4 rounded-[6px] border border-hairline bg-paper p-4">
                        <div className="flex items-baseline justify-between gap-3">
                            <h2 className="min-w-0 truncate font-serif text-xl">
                                {project.name}
                            </h2>
                            <ProjectActions
                                project={{ id: project.id, name: project.name }}
                                canOpen={false}
                            />
                        </div>
                        <dl className="grid gap-2 text-sm">
                            <div className="flex justify-between gap-3">
                                <dt className="shrink-0 text-umber">Room</dt>
                                <dd className="min-w-0 text-right font-medium">
                                    {project.room_source === 'upload'
                                        ? project.room_source_label
                                        : `${project.room_length_m} m × ${project.room_width_m} m · ${project.room_height_m} m`}
                                </dd>
                            </div>
                            <div className="flex items-center justify-between gap-3">
                                <dt className="shrink-0 text-umber">
                                    <label htmlFor="project-budget">
                                        Budget
                                    </label>
                                </dt>
                                <dd className="w-44 min-w-0">
                                    <BudgetPicker
                                        id="project-budget"
                                        value={project.budget_range ?? ''}
                                        options={designChoices.budgets}
                                        disabled={savingBudget}
                                        onChange={changeBudget}
                                        className="h-9 bg-canvas pr-2 pl-2.5 text-sm font-medium"
                                    />
                                </dd>
                            </div>
                        </dl>
                        <SiteButton
                            type="button"
                            variant="dark"
                            className="w-full"
                            onClick={() => setDesigningWithAi(true)}
                            disabled={!roomSize}
                        >
                            <Sparkles className="size-4" aria-hidden="true" />
                            Design with AI
                        </SiteButton>

                        <div className="grid gap-2 border-t border-hairline pt-4">
                            <h3 className="flex items-baseline justify-between font-mono text-[11px] tracking-[0.16em] text-umber uppercase">
                                Furniture in this room
                                <span className="tabular-nums">
                                    {pieces.length}
                                </span>
                            </h3>
                            {pieces.length === 0 ? (
                                <p className="py-4 text-center text-sm text-umber">
                                    Add pieces from the catalogue on the left.
                                </p>
                            ) : (
                                <ul className="grid max-h-[22rem] gap-1 overflow-y-auto">
                                    {pieces.map((piece) => {
                                        const product = productsMap.get(
                                            piece.productId,
                                        );

                                        if (!product) {
                                            return null;
                                        }

                                        const isSelected =
                                            selected === piece.key;

                                        return (
                                            <li
                                                key={piece.key}
                                                className={cn(
                                                    'flex items-center gap-1 rounded-[4px] text-sm transition-colors',
                                                    isSelected
                                                        ? 'bg-brand/10 text-espresso'
                                                        : 'text-umber hover:bg-espresso/[0.04]',
                                                    conflicts.has(piece.key) &&
                                                        'ring-1 ring-warning/60',
                                                )}
                                            >
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        goToPiece(piece.key)
                                                    }
                                                    aria-current={
                                                        isSelected
                                                            ? 'true'
                                                            : undefined
                                                    }
                                                    className="flex min-w-0 flex-1 items-center gap-2 px-2 py-2.5 text-left"
                                                >
                                                    <span className="min-w-0 flex-1 truncate font-medium">
                                                        {product.name}
                                                    </span>
                                                    <span className="shrink-0 tabular-nums">
                                                        {formatMoney(
                                                            product.price,
                                                        )}
                                                    </span>
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        removePiece(piece.key)
                                                    }
                                                    aria-label={`Remove ${product.name} from this room`}
                                                    title="Remove from room"
                                                    className="mr-1 grid size-8 shrink-0 place-items-center rounded-[4px] text-umber hover:bg-warning/10 hover:text-warning"
                                                >
                                                    <Trash2
                                                        className="size-4"
                                                        aria-hidden="true"
                                                    />
                                                </button>
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}
                        </div>
                    </div>

                    {over && budgetLimit !== null && (
                        <BudgetSavings
                            overBy={total - budgetLimit}
                            alternatives={alternatives}
                            onSwap={swapPiece}
                        />
                    )}

                    {selectedProduct ? (
                        <PieceInfo
                            product={selectedProduct}
                            onClose={() => setSelected(null)}
                        />
                    ) : (
                        pieces.length > 0 && (
                            <div className="rounded-[6px] border border-hairline bg-paper p-4 text-center text-sm text-umber">
                                Click a piece in the room or in the list to see
                                its details.
                            </div>
                        )
                    )}
                </aside>
            </div>

            {/* Toolbar */}
            <footer className="sticky bottom-0 z-30 -mx-5 mt-4 border-t border-hairline bg-canvas/95 px-5 py-4 backdrop-blur-md sm:-mx-10 sm:px-10">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
                        <BudgetSummary
                            budgetLabel={project.budget_range_label}
                            budgetLimit={budgetLimit}
                            total={total}
                        />
                        {conflicts.size > 0 && (
                            <span className="inline-flex items-center gap-1.5 rounded-[4px] bg-warning/10 px-2.5 py-1 font-mono text-[10px] tracking-[0.12em] text-warning uppercase">
                                <X className="size-3.5" aria-hidden="true" />
                                {conflicts.size} issue
                                {conflicts.size === 1 ? '' : 's'}
                            </span>
                        )}
                    </div>
                    <div className="flex items-center gap-3">
                        {dirty && (
                            <span className="inline-flex items-center gap-1.5 rounded-[4px] bg-warning/10 px-2.5 py-1 font-mono text-[10px] tracking-[0.12em] text-warning uppercase">
                                Unsaved changes
                            </span>
                        )}
                        <SiteButton
                            type="button"
                            variant="outline"
                            onClick={undo}
                            disabled={!canUndo}
                            title="Undo (Ctrl+Z / ⌘Z)"
                            data-test="undo-layout"
                        >
                            <Undo2 className="size-4" aria-hidden="true" />
                            Undo
                        </SiteButton>
                        <SiteButton
                            type="button"
                            variant="dark"
                            onClick={save}
                            disabled={!scene}
                            isLoading={saving}
                            loadingLabel="Saving…"
                            data-test="save-layout"
                        >
                            <Save className="size-4" aria-hidden="true" />
                            Save layout
                        </SiteButton>
                    </div>
                </div>
            </footer>

            <AiDesignDialog
                open={designingWithAi}
                onClose={() => setDesigningWithAi(false)}
                projectId={project.id}
                roomSize={roomSize}
                pieces={pieces}
                choices={designChoices}
                budget={project.budget_range}
                onBudgetChange={changeBudget}
                onApply={applyDesign}
            />
            <ProductDetailDialog
                product={previewing}
                onClose={() => setPreviewing(null)}
                actions={
                    previewing && (
                        <SiteButton
                            type="button"
                            variant="primary"
                            disabled={!previewing.model_url || !scene?.room}
                            onClick={() => addFromCatalog(previewing)}
                        >
                            <Plus className="size-4" aria-hidden="true" />
                            Add to this room
                        </SiteButton>
                    )
                }
            />
        </>
    );
}

/**
 * The selected piece as the provider listed it. Sizes are fixed by the
 * provider, so they are shown, never edited.
 */
function PieceInfo({
    product,
    onClose,
}: {
    product: Product;
    onClose: () => void;
}) {
    return (
        <div className="grid min-w-0 gap-4 rounded-[6px] border border-hairline bg-paper p-4">
            <div className="flex items-start justify-between gap-3">
                <div className="grid min-w-0 gap-1">
                    <h3 className="truncate font-serif text-2xl">
                        {product.name}
                    </h3>
                    <p className="text-sm text-umber">
                        {[product.brand, product.category_label]
                            .filter(Boolean)
                            .join(' · ')}
                    </p>
                </div>
                <button
                    type="button"
                    onClick={onClose}
                    className="grid size-9 shrink-0 place-items-center rounded-[6px] text-umber hover:bg-espresso/[0.06]"
                    aria-label="Close details"
                >
                    <X className="size-4" aria-hidden="true" />
                </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
                <ConditionBadge product={product} />
                {product.is_sample && <SampleBadge />}
            </div>

            {product.is_second_hand && product.defect_notes && (
                <p className="rounded-[6px] bg-brand/[0.07] px-3 py-2 text-xs text-brand-strong">
                    Wear: {product.defect_notes}
                </p>
            )}

            <dl className="grid grid-cols-3 gap-3 border-y border-hairline py-3 text-sm">
                {(
                    [
                        ['Length (m)', product.length_m],
                        ['Width (m)', product.width_m],
                        ['Height (m)', product.height_m],
                    ] as const
                ).map(([label, value]) => (
                    <div key={label}>
                        <dt className="text-umber">{label}</dt>
                        <dd className="font-medium tabular-nums">
                            {value.toFixed(2)}
                        </dd>
                    </div>
                ))}
            </dl>

            <div className="flex items-baseline justify-between text-sm">
                <span className="text-umber">Price</span>
                <span className="font-medium tabular-nums">
                    {formatMoney(product.price)}
                </span>
            </div>

            {product.description && (
                <p className="text-sm text-umber">{product.description}</p>
            )}
        </div>
    );
}

/** A small labelled dropdown that fits two to a row in the catalogue. */
function CompactSelect({
    label,
    value,
    onChange,
    options,
}: {
    label: string;
    value: string;
    onChange: (value: string) => void;
    options: Array<{ value: string; label: string }>;
}) {
    return (
        <label className="relative min-w-0">
            <span className="sr-only">{label}</span>
            <select
                value={value}
                onChange={(event) => onChange(event.target.value)}
                className="h-9 w-full min-w-0 appearance-none truncate rounded-[6px] border border-hairline bg-canvas pr-7 pl-2.5 text-[13px] text-espresso focus:border-espresso/60 focus:outline-none"
            >
                {options.map((option) => (
                    <option key={option.value} value={option.value}>
                        {option.label}
                    </option>
                ))}
            </select>
            <ChevronDown
                className="pointer-events-none absolute top-1/2 right-2 size-3.5 -translate-y-1/2 text-umber/70"
                aria-hidden="true"
            />
        </label>
    );
}

/**
 * Your budget and the current total side by side, with a bar showing how
 * much of the budget the room uses.
 */
function BudgetSummary({
    budgetLabel,
    budgetLimit,
    total,
}: {
    budgetLabel: string | null;
    budgetLimit: number | null;
    total: number;
}) {
    const isOver = budgetLimit !== null && total > budgetLimit;
    const used =
        budgetLimit === null || budgetLimit === 0
            ? 0
            : Math.min(1, total / budgetLimit);

    return (
        <div className="grid min-w-[16rem] gap-2">
            <dl className="grid grid-cols-2 gap-x-8">
                <div className="grid">
                    <dt className="font-mono text-[11px] tracking-[0.16em] text-umber uppercase">
                        Your budget
                    </dt>
                    <dd className="font-serif text-2xl leading-tight tabular-nums">
                        {budgetLabel ?? 'Not set'}
                    </dd>
                </div>
                <div className="grid">
                    <dt className="font-mono text-[11px] tracking-[0.16em] text-umber uppercase">
                        Current total
                    </dt>
                    <dd
                        className={cn(
                            'font-serif text-2xl leading-tight tabular-nums',
                            isOver ? 'text-warning' : 'text-espresso',
                        )}
                        data-test="total-price"
                    >
                        {formatMoney(total)}
                    </dd>
                </div>
            </dl>
            {budgetLimit !== null && (
                <div className="grid gap-1">
                    <div
                        className="h-1.5 overflow-hidden rounded-full bg-espresso/10"
                        role="progressbar"
                        aria-label="Budget used"
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={Math.round(used * 100)}
                    >
                        <div
                            className={cn(
                                'h-full rounded-full transition-[width] duration-300',
                                isOver ? 'bg-warning' : 'bg-brand',
                            )}
                            style={{ width: `${used * 100}%` }}
                        />
                    </div>
                    <span
                        className={cn(
                            'text-xs font-medium tabular-nums',
                            isOver ? 'text-warning' : 'text-umber',
                        )}
                    >
                        {isOver
                            ? `${formatMoney(total - budgetLimit)} over budget`
                            : `${formatMoney(budgetLimit - total)} left`}
                    </span>
                </div>
            )}
        </div>
    );
}

/** Cheaper pieces of the same kind that bring the room back towards its budget. */
function BudgetSavings({
    overBy,
    alternatives,
    onSwap,
}: {
    overBy: number;
    alternatives: Alternative[];
    onSwap: (pieceKey: string, productId: number) => void;
}) {
    return (
        <section
            aria-label="Cheaper alternatives"
            className="grid min-w-0 gap-4 rounded-[6px] border border-warning/30 bg-paper p-4"
            data-test="budget-savings"
        >
            <div className="grid gap-1">
                <h2 className="font-mono text-[11px] tracking-[0.16em] text-umber uppercase">
                    Recommended alternatives
                </h2>
                <p className="flex items-center gap-1.5 text-sm font-medium text-warning tabular-nums">
                    <TriangleAlert
                        className="size-4 shrink-0"
                        aria-hidden="true"
                    />
                    You are {formatMoney(overBy)} over budget.
                </p>
            </div>

            {alternatives.length === 0 ? (
                <p className="text-sm text-umber">
                    No cheaper piece of the same kind and size is listed yet.
                    Remove a piece, or choose a higher budget.
                </p>
            ) : (
                <ul className="grid gap-4">
                    {alternatives.map((alternative) => {
                        return (
                            <li
                                key={alternative.pieceKey}
                                className="grid gap-3 border-t border-hairline pt-4 first:border-t-0 first:pt-0"
                            >
                                <SwapProduct
                                    label="In your room"
                                    product={alternative.current}
                                />
                                <ArrowDown
                                    className="mx-auto size-4 text-umber"
                                    aria-hidden="true"
                                />
                                <SwapProduct
                                    label="Cheaper choice"
                                    product={alternative.replacement}
                                    saving={alternative.saving}
                                />
                                <SiteButton
                                    type="button"
                                    variant="dark"
                                    className="w-full"
                                    onClick={() =>
                                        onSwap(
                                            alternative.pieceKey,
                                            alternative.replacement.id,
                                        )
                                    }
                                    data-test={`swap-${alternative.replacement.id}`}
                                >
                                    Replace item
                                </SiteButton>
                            </li>
                        );
                    })}
                </ul>
            )}
        </section>
    );
}

function SwapProduct({
    label,
    product,
    saving,
}: {
    label: string;
    product: Product;
    saving?: number;
}) {
    return (
        <div className="flex min-w-0 items-center gap-3">
            <ModelThumbnail
                url={product.model_url}
                imageUrl={product.thumbnail_url}
                size={{
                    length: product.length_m,
                    width: product.width_m,
                    height: product.height_m,
                }}
                alt=""
                className="size-16 shrink-0 rounded-[6px] ring-1 ring-hairline ring-inset"
            />
            <div className="grid min-w-0 gap-0.5 text-sm">
                <span className="font-mono text-[10px] tracking-[0.14em] text-umber uppercase">
                    {label}
                </span>
                <span className="font-medium break-words">{product.name}</span>
                <span className="text-umber tabular-nums">
                    {formatMoney(product.price)}
                    {saving !== undefined && (
                        <span className="ml-2 font-medium text-emerald-700">
                            Save {formatMoney(saving)}
                        </span>
                    )}
                </span>
            </div>
        </div>
    );
}
