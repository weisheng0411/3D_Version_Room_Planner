import { Head, router, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    ArrowUpDown,
    Camera,
    ChevronDown,
    Download,
    Minimize2,
    Maximize2,
    Plus,
    RotateCcw,
    Save,
    Search,
    Sparkles,
    Trash2,
    X,
} from 'lucide-react';
import type { FormEvent, ReactNode } from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SiteButton, SiteLink } from '@/components/site/site-button';
import {
    ConditionBadge,
    SampleBadge,
} from '@/components/studio/product-badges';
import CatalogTile from '@/components/studio/catalog-tile';
import PageHeader from '@/components/studio/page-header';
import ProductDetailDialog from '@/components/studio/product-detail-dialog';
import ProjectActions from '@/components/studio/project-actions';
import { formatMoney } from '@/lib/money';
import { cn } from '@/lib/utils';
import { index, update as rename, duplicate } from '@/routes/customer/projects';
import { marketplace } from '@/routes';
import { update as saveLayout } from '@/routes/customer/projects/layout';
import { initialPlacement } from '@/lib/three/collision';
import type {
    EditorScene,
    Piece,
    PieceModel,
    PieceState,
    RoomInfo,
} from '@/lib/three/editor-scene';
import AiDesignDialog from '@/components/studio/ai-design-dialog';
import type {
    DesignChoices,
    SuggestedItem,
} from '@/components/studio/ai-design-dialog';
import { EditorScene as EditorSceneClass } from '@/lib/three/editor-scene';
import type { DesignProject, Product, ProjectItem } from '@/types';

type Props = {
    project: DesignProject;
    items: ProjectItem[];
    placedProducts: Product[];
    catalog: Product[];
    otherProjects: { id: number; name: string }[];
    designChoices: DesignChoices;
};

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
    otherProjects,
    designChoices,
}: Props) {
    const { auth } = usePage().props;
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

        for (const product of catalog) {
            if (product.model_url) {
                map.set(product.id, {
                    length: product.length_m,
                    width: product.width_m,
                    height: product.height_m,
                    url: product.model_url,
                });
            }
        }

        return map;
    });
    const [selected, setSelected] = useState<string | null>(null);
    const [conflicts, setConflicts] = useState<Set<string>>(new Set());
    const [mode, setMode] = useState<'translate' | 'rotate' | 'scale'>(
        'translate',
    );
    const [search, setSearch] = useState('');
    const [filterCategory, setFilterCategory] = useState('');
    const [filterCondition, setFilterCondition] = useState<
        'new' | 'second_hand' | ''
    >('');
    const [previewing, setPreviewing] = useState<Product | null>(null);
    const nextPieceId = useRef(0);
    const [roomSize, setRoomSize] = useState<RoomInfo['size'] | null>(null);
    const [designingWithAi, setDesigningWithAi] = useState(false);
    const [ceilingHidden, setCeilingHidden] = useState(false);
    const [view, setView] = useState<'perspective' | 'top'>('perspective');
    const [dirty, setDirty] = useState(false);
    const [saving, setSaving] = useState(false);
    const [showingRename, setShowingRename] = useState(false);
    const [renameValue, setRenameValue] = useState(project.name);
    const productsMap = useMemo(
        () => new Map(catalog.map((p) => [p.id, p])),
        [catalog],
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
                  };

        const editor = new EditorSceneClass(hostRef.current, spec, {
            onSelect: setSelected,
            onChange: (key, transform, done) => {
                setPieces((current) =>
                    current.map((piece) =>
                        piece.key === key ? { ...piece, ...transform } : piece,
                    ),
                );
                if (done) {
                    setDirty(true);
                }
            },
            onRoom: (room) => {
                setRoomSize(room?.size ?? null);

                if (room?.convertedFromCentimetres) {
                    console.log(
                        'Room model was in centimetres and was converted to metres.',
                    );
                }
            },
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
        if (!scene) {
            return;
        }

        scene.setPieces(pieces, models);
    }, [scene, pieces, models]);

    useEffect(() => {
        scene?.select(selected);
    }, [scene, pieces, selected]);

    useEffect(() => {
        if (!scene) {
            return;
        }

        scene.setConflicts(conflicts);
    }, [scene, conflicts]);

    useEffect(() => {
        if (!scene) {
            return;
        }

        scene.setMode(mode);
    }, [scene, mode]);

    useEffect(() => {
        if (!scene) {
            return;
        }

        scene.setCeilingHidden(ceilingHidden);
    }, [scene, ceilingHidden]);

    useEffect(() => {
        if (!scene) {
            return;
        }

        if (view === 'top') {
            scene.topView();
        } else {
            scene.frameRoom();
        }
    }, [scene, view]);

    // Recalculate conflicts when pieces or project change
    useEffect(() => {
        if (!scene?.room) {
            return;
        }

        const roomBounds = scene.room.bounds;
        const pieceMap = new Map();

        for (const [key, piece] of scene.pieces) {
            pieceMap.set(key, piece);
        }

        const placementMap = new Map();

        // Use collision.ts findConflicts
        // For now, skip detailed conflict detection until we import it

        // Simple conflict check: boundary problems
        const conflictKeys = new Set<string>();
        for (const [key, piece] of scene.pieces) {
            const hit = piece.helpers.children[0];
            const halfX = (hit.scale.x * piece.pivot.scale.x) / 2;
            const halfZ = (hit.scale.z * piece.pivot.scale.z) / 2;
            const minX = piece.pivot.position.x - halfX;
            const maxX = piece.pivot.position.x + halfX;
            const minZ = piece.pivot.position.z - halfZ;
            const maxZ = piece.pivot.position.z + halfZ;
            const bottom = piece.pivot.position.y;
            const top =
                piece.pivot.position.y + hit.scale.y * piece.pivot.scale.y;

            if (minX < roomBounds.minX || maxX > roomBounds.maxX) {
                conflictKeys.add(key);
            }
            if (minZ < roomBounds.minZ || maxZ > roomBounds.maxZ) {
                conflictKeys.add(key);
            }
            if (bottom < roomBounds.floor) {
                conflictKeys.add(key);
            }
            if (top > roomBounds.ceiling) {
                conflictKeys.add(key);
            }
        }

        setConflicts(conflictKeys);
    }, [scene, pieces]);

    const total = totalPrice(pieces, productsMap);
    const budget = project.budget ?? 0;
    const over = budget > 0 && total > budget;

    function addFromCatalog(product: Product) {
        const room = scene?.room?.bounds;
        const model = models.get(product.id);

        if (!model || !room) {
            return;
        }

        const key = `new-${nextPieceId.current++}`;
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
            const { x, y, z } = initialPlacement(
                { ...model, x: 0, y: room.floor, z: 0, rotation: 0 },
                room,
                occupied,
            );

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

        setPieces((current) => [...current, ...added]);
        setSelected(null);
        setDirty(true);
    }

    function save() {
        if (!scene || !dirty) {
            return;
        }

        setSaving(true);

        const snapshot = scene.snapshot(1200, 900);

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
                thumbnail: snapshot,
            },
            {
                preserveScroll: true,
                onFinish: () => {
                    setSaving(false);
                    setDirty(false);
                },
            },
        );
    }

    function renameProject(event: FormEvent) {
        event.preventDefault();
        router.put(
            rename(project.id).url,
            { name: renameValue },
            {
                preserveScroll: true,
                onSuccess: () => setShowingRename(false),
            },
        );
    }

    function duplicateProject() {
        router.post(
            duplicate(project.id).url,
            { name: `${project.name} (copy)` },
            {
                preserveScroll: true,
            },
        );
    }

    // Before unload / navigation warning
    useEffect(() => {
        const handleBeforeUnload = (event: BeforeUnloadEvent) => {
            if (dirty) {
                event.preventDefault();
                event.returnValue = '';
            }
        };

        window.addEventListener('beforeunload', handleBeforeUnload);

        return () =>
            window.removeEventListener('beforeunload', handleBeforeUnload);
    }, [dirty]);

    // Keyboard shortcuts
    useEffect(() => {
        function handleKey(event: KeyboardEvent) {
            if ((event.metaKey || event.ctrlKey) && event.key === 's') {
                event.preventDefault();
                save();
            }
            if (event.key === 'Delete' || event.key === 'Backspace') {
                if (
                    selected &&
                    !document.activeElement?.matches('input, textarea, select')
                ) {
                    setPieces((current) =>
                        current.filter((p) => p.key !== selected),
                    );
                    setSelected(null);
                    setDirty(true);
                }
            }
        }

        window.addEventListener('keydown', handleKey);

        return () => window.removeEventListener('keydown', handleKey);
    }, [selected, dirty]);

    const filteredCatalog = catalog.filter((product) => {
        if (
            search &&
            !product.name.toLowerCase().includes(search.toLowerCase())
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

    const selectedProduct = selected
        ? pieces.find((p) => p.key === selected)
        : null;
    const selectedProductInfo = selectedProduct
        ? productsMap.get(selectedProduct.productId)
        : null;

    return (
        <>
            <Head title={project.name} />
            <div className="theme-site min-h-svh bg-canvas font-sans text-espresso antialiased">
                <header className="sticky top-0 z-40 border-b border-hairline bg-canvas/90 backdrop-blur-md">
                    <div className="mx-auto flex h-16 max-w-[90rem] items-center justify-between gap-6 px-5 sm:px-10">
                        <div className="flex min-w-0 items-center gap-10">
                            <SiteLink
                                href={index()}
                                className="inline-flex w-fit items-center gap-2 text-sm text-umber hover:text-espresso"
                            >
                                <ArrowLeft
                                    className="size-4"
                                    aria-hidden="true"
                                />
                                My Design Projects
                            </SiteLink>
                        </div>

                        <div className="flex items-center gap-2 text-sm">
                            <span className="hidden items-center gap-2 text-umber xl:flex">
                                {auth.user?.name}
                                <span className="rounded-[4px] border border-hairline px-1.5 py-0.5 font-mono text-[10px] tracking-[0.14em] uppercase">
                                    {auth.user?.role}
                                </span>
                            </span>
                            <SiteLink
                                href={marketplace()}
                                variant="quiet"
                                className="hidden h-10 items-center gap-2 rounded-[6px] px-3 text-umber hover:bg-espresso/[0.06] hover:text-espresso sm:inline-flex"
                            >
                                <Plus className="size-4" aria-hidden="true" />
                                Marketplace
                            </SiteLink>
                            <SiteLink
                                href={index()}
                                as="button"
                                onClick={() => router.flushAll()}
                                variant="quiet"
                                className="hidden h-10 items-center gap-2 rounded-[6px] px-3 text-umber hover:bg-espresso/[0.06] hover:text-espresso sm:inline-flex"
                            >
                                Log out
                            </SiteLink>
                        </div>
                    </div>
                </header>

                <main className="mx-auto min-h-0 max-w-none flex-1 px-5 py-5 sm:px-10 lg:py-8">
                    <div className="grid gap-4 lg:grid-cols-[280px_1fr_320px] lg:gap-4">
                        {/* Left: Catalogue */}
                        <aside className="grid min-w-0 grid-cols-1 content-start overflow-x-hidden overflow-y-auto rounded-[6px] border border-hairline bg-paper lg:sticky lg:top-[6rem] lg:max-h-[calc(100vh-7rem)]">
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
                                            setSearch(event.target.value)
                                        }
                                        placeholder="Search by name…"
                                        aria-label="Search furniture by name"
                                        className="h-9 w-full rounded-[6px] border border-hairline bg-canvas pr-3 pl-9 text-sm placeholder:text-umber/45 focus:border-espresso/60 focus:outline-none"
                                    />
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                    <CompactSelect
                                        label="Category"
                                        value={filterCategory}
                                        onChange={setFilterCategory}
                                        options={categories}
                                    />
                                    <CompactSelect
                                        label="Condition"
                                        value={filterCondition}
                                        onChange={(value) =>
                                            setFilterCondition(
                                                value as
                                                    | 'new'
                                                    | 'second_hand'
                                                    | '',
                                            )
                                        }
                                        options={[
                                            {
                                                value: '',
                                                label: 'New & used',
                                            },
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
                                        <li
                                            key={product.id}
                                            className="min-w-0"
                                        >
                                            <CatalogTile
                                                product={product}
                                                onPreview={() =>
                                                    setPreviewing(product)
                                                }
                                                onAdd={() =>
                                                    addFromCatalog(product)
                                                }
                                            />
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </aside>

                        {/* Centre: 3D Canvas */}
                        <section
                            ref={hostRef}
                            className="relative overflow-hidden rounded-[6px] border border-hairline bg-sand/60 lg:max-h-[calc(100vh-7rem)]"
                        >
                            <div
                                className="absolute top-3 right-3 z-10 flex items-center gap-1"
                                role="group"
                                aria-label="View controls"
                            >
                                <SiteButton
                                    variant="light"
                                    scale="md"
                                    onClick={() => setView('perspective')}
                                    aria-pressed={view === 'perspective'}
                                    aria-label="Perspective view"
                                >
                                    <Camera
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                </SiteButton>
                                <SiteButton
                                    variant="light"
                                    scale="md"
                                    onClick={() => setView('top')}
                                    aria-pressed={view === 'top'}
                                    aria-label="Top-down plan view"
                                >
                                    <Minimize2
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                </SiteButton>
                                <SiteButton
                                    variant="light"
                                    scale="md"
                                    onClick={() => setCeilingHidden((h) => !h)}
                                    aria-pressed={ceilingHidden}
                                    aria-label="Hide ceiling to see inside"
                                >
                                    <Maximize2
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                </SiteButton>
                            </div>

                            <div
                                className="absolute top-3 left-3 z-10 flex flex-wrap gap-1"
                                role="group"
                                aria-label="Transform mode"
                            >
                                {(
                                    ['translate', 'rotate', 'scale'] as const
                                ).map((m) => (
                                    <SiteButton
                                        key={m}
                                        variant={
                                            mode === m ? 'primary' : 'light'
                                        }
                                        scale="md"
                                        onClick={() => setMode(m)}
                                        aria-pressed={mode === m}
                                        aria-label={
                                            m === 'translate'
                                                ? 'Move'
                                                : m === 'rotate'
                                                  ? 'Rotate'
                                                  : 'Resize'
                                        }
                                    >
                                        {m === 'translate' && (
                                            <ArrowUpDown
                                                className="size-4"
                                                aria-hidden="true"
                                            />
                                        )}
                                        {m === 'rotate' && (
                                            <RotateCcw
                                                className="size-4"
                                                aria-hidden="true"
                                            />
                                        )}
                                        {m === 'scale' && (
                                            <Maximize2
                                                className="size-4"
                                                aria-hidden="true"
                                            />
                                        )}
                                    </SiteButton>
                                ))}
                            </div>

                            <div
                                className="absolute right-3 bottom-3 left-3 z-10 flex justify-center gap-2"
                                role="group"
                                aria-label="Room info"
                            >
                                {project.room_source === 'upload' ? (
                                    <span className="inline-flex items-center gap-1.5 rounded-[4px] bg-paper/90 px-3 py-1.5 text-xs font-medium text-umber backdrop-blur">
                                        {project.room_source_label}
                                    </span>
                                ) : (
                                    <span className="inline-flex items-center gap-1.5 rounded-[4px] bg-paper/90 px-3 py-1.5 text-xs font-medium text-umber backdrop-blur">
                                        {project.room_length_m} ×{' '}
                                        {project.room_width_m} m ·{' '}
                                        {project.room_height_m} m ceiling
                                    </span>
                                )}
                            </div>

                            {conflicts.size > 0 && (
                                <div className="absolute right-3 bottom-3 left-3 z-10 flex justify-center">
                                    <span className="inline-flex animate-pulse items-center gap-1.5 rounded-[4px] bg-warning px-3 py-1.5 text-xs font-medium text-white">
                                        <X
                                            className="size-3.5"
                                            aria-hidden="true"
                                        />
                                        {conflicts.size} piece
                                        {conflicts.size === 1 ? '' : 's'} need
                                        attention: overlap or outside walls
                                    </span>
                                </div>
                            )}
                        </section>

                        {/* Right: Properties */}
                        <aside className="grid min-w-0 grid-cols-1 content-start gap-4 overflow-x-hidden overflow-y-auto lg:sticky lg:top-[6rem] lg:max-h-[calc(100vh-7rem)]">
                            <div className="grid min-w-0 gap-4 rounded-[6px] border border-hairline bg-paper p-4">
                                <div className="flex items-baseline justify-between gap-3">
                                    <h2 className="font-mono text-[11px] tracking-[0.16em] text-umber uppercase">
                                        Project
                                    </h2>
                                    <ProjectActions
                                        project={{
                                            id: project.id,
                                            name: project.name,
                                        }}
                                        canOpen={false}
                                    />
                                </div>
                                <dl className="grid gap-3 text-sm">
                                    <div className="flex justify-between gap-3">
                                        <dt className="shrink-0 text-umber">
                                            Name
                                        </dt>
                                        <dd className="min-w-0 text-right font-medium break-words">
                                            {project.name}
                                        </dd>
                                    </div>
                                    <div className="flex justify-between gap-3">
                                        <dt className="shrink-0 text-umber">
                                            Room
                                        </dt>
                                        <dd className="min-w-0 text-right font-medium">
                                            {project.room_source === 'upload'
                                                ? project.room_source_label
                                                : `${project.room_length_m} × ${project.room_width_m} m · ${project.room_height_m} m`}
                                        </dd>
                                    </div>
                                    <div className="flex justify-between">
                                        <dt className="text-umber">Budget</dt>
                                        <dd className="text-right font-medium tabular-nums">
                                            {budget > 0
                                                ? formatMoney(budget)
                                                : 'Not set'}
                                        </dd>
                                    </div>
                                    <div className="flex justify-between border-t border-hairline pt-3">
                                        <dt className="text-umber">
                                            Total price
                                        </dt>
                                        <dd
                                            className={cn(
                                                'text-right font-medium tabular-nums',
                                                over && 'text-warning',
                                            )}
                                        >
                                            {formatMoney(total)}
                                        </dd>
                                    </div>
                                    {budget > 0 && (
                                        <div className="flex items-baseline justify-between">
                                            <dt className="font-serif text-lg">
                                                {total <= budget
                                                    ? 'Remaining'
                                                    : 'Over'}
                                            </dt>
                                            <dd
                                                className={cn(
                                                    'text-right font-serif text-2xl tabular-nums',
                                                    over
                                                        ? 'text-warning'
                                                        : 'text-brand',
                                                )}
                                            >
                                                {formatMoney(
                                                    Math.abs(budget - total),
                                                )}
                                            </dd>
                                        </div>
                                    )}
                                </dl>
                                <SiteButton
                                    type="button"
                                    variant="dark"
                                    className="w-full"
                                    onClick={() => setDesigningWithAi(true)}
                                    disabled={!roomSize}
                                >
                                    <Sparkles
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                    Design with AI
                                </SiteButton>
                                {pieces.length > 0 && (
                                    <div className="grid gap-2 border-t border-hairline pt-4">
                                        <h3 className="font-mono text-[11px] tracking-[0.16em] text-umber uppercase">
                                            Furniture in this room
                                        </h3>
                                        <ul className="grid max-h-60 gap-1.5 overflow-y-auto">
                                            {pieces.map((piece) => {
                                                const product = productsMap.get(
                                                    piece.productId,
                                                );

                                                return product ? (
                                                    <li
                                                        key={piece.key}
                                                        className={cn(
                                                            'flex items-center gap-3 rounded-[4px] px-2 py-2 text-sm transition-colors',
                                                            selected ===
                                                                piece.key
                                                                ? 'bg-brand/10 text-espresso'
                                                                : 'text-umber hover:bg-espresso/[0.04]',
                                                        )}
                                                    >
                                                        <ConditionBadge
                                                            product={product}
                                                            className="shrink-0"
                                                        />
                                                        <span className="min-w-0 truncate font-medium">
                                                            {product.name}
                                                        </span>
                                                        <span className="ml-auto shrink-0 tabular-nums">
                                                            {formatMoney(
                                                                product.price,
                                                            )}
                                                        </span>
                                                    </li>
                                                ) : null;
                                            })}
                                        </ul>
                                    </div>
                                )}
                            </div>

                            {selectedProductInfo && (
                                <ProductProperties
                                    piece={selectedProduct!}
                                    product={selectedProductInfo}
                                    onClose={() => setSelected(null)}
                                    onRotate={(delta) => {
                                        if (!scene) return;
                                        const piece = scene.pieces.get(
                                            selected!,
                                        );
                                        if (!piece) return;
                                        const angle =
                                            piece.pivot.rotation.y + delta;
                                        piece.pivot.rotation.y = angle;
                                        scene.emitChange(false);
                                    }}
                                    onScale={(axis, delta) => {
                                        if (!scene) return;
                                        const piece = scene.pieces.get(
                                            selected!,
                                        );
                                        if (!piece) return;
                                        const scale =
                                            piece.pivot.scale[axis] + delta;
                                        piece.pivot.scale[axis] = Math.max(
                                            0.1,
                                            Math.min(10, scale),
                                        );
                                        scene.emitChange(false);
                                    }}
                                    onDelete={() => {
                                        setPieces((current) =>
                                            current.filter(
                                                (p) => p.key !== selected,
                                            ),
                                        );
                                        setSelected(null);
                                        setDirty(true);
                                    }}
                                />
                            )}

                            {!selectedProductInfo && pieces.length > 0 && (
                                <div className="rounded-[6px] border border-hairline bg-paper p-4 text-center text-sm text-umber">
                                    Click a piece in the room or the list to see
                                    its details and edit it.
                                </div>
                            )}
                        </aside>
                    </div>

                    {/* Toolbar */}
                    <footer className="sticky bottom-0 z-50 -mx-5 mt-4 grid gap-3 border-t border-hairline bg-canvas/95 px-5 py-4 backdrop-blur-md sm:-mx-10 sm:px-10">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex flex-wrap items-center gap-4">
                                {dirty && (
                                    <span className="inline-flex items-center gap-1.5 rounded-[4px] bg-warning/10 px-2.5 py-1 font-mono text-[10px] tracking-[0.12em] text-warning uppercase">
                                        <Save
                                            className="size-3.5"
                                            aria-hidden="true"
                                        />
                                        Unsaved changes
                                    </span>
                                )}
                                <span
                                    className={cn(
                                        'text-sm font-medium tabular-nums',
                                        over && 'text-warning',
                                    )}
                                >
                                    Total: {formatMoney(total)}
                                    {budget > 0 && ` / ${formatMoney(budget)}`}
                                </span>
                                {conflicts.size > 0 && (
                                    <span className="inline-flex items-center gap-1.5 rounded-[4px] bg-warning/10 px-2.5 py-1 font-mono text-[10px] tracking-[0.12em] text-warning uppercase">
                                        <X
                                            className="size-3.5"
                                            aria-hidden="true"
                                        />
                                        {conflicts.size} issue
                                        {conflicts.size === 1 ? '' : 's'}
                                    </span>
                                )}
                            </div>
                            <div className="flex items-center gap-2">
                                <SiteButton
                                    type="button"
                                    variant="outline"
                                    onClick={() => setShowingRename(true)}
                                    data-test="rename-project"
                                >
                                    Rename
                                </SiteButton>
                                <SiteButton
                                    type="button"
                                    variant="outline"
                                    onClick={duplicateProject}
                                    data-test="duplicate-project"
                                >
                                    <Plus
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                    Duplicate
                                </SiteButton>
                                <SiteButton
                                    type="button"
                                    variant="dark"
                                    onClick={save}
                                    isLoading={saving}
                                    loadingLabel={saving ? 'Saving…' : 'Saved'}
                                    data-test="save-layout"
                                >
                                    <Save
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                    Save layout
                                </SiteButton>
                            </div>
                        </div>
                    </footer>
                </main>
            </div>

            <AiDesignDialog
                open={designingWithAi}
                onClose={() => setDesigningWithAi(false)}
                projectId={project.id}
                roomSize={roomSize}
                pieces={pieces}
                choices={designChoices}
                products={catalog.filter((product) => product.model_url)}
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

            {showingRename && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-espresso/50"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="rename-title"
                >
                    <div className="w-full max-w-md rounded-[8px] bg-canvas p-6 text-espresso">
                        <h2
                            id="rename-title"
                            className="mb-4 font-serif text-3xl"
                        >
                            Rename project
                        </h2>
                        <form
                            onSubmit={renameProject}
                            noValidate
                            className="grid gap-4"
                        >
                            <input
                                type="text"
                                value={renameValue}
                                onChange={(event) =>
                                    setRenameValue(event.target.value)
                                }
                                autoFocus
                                className="h-11 rounded-[6px] border border-hairline bg-paper px-4 text-base focus:border-espresso/60 focus:outline-none"
                            />
                            <div className="flex justify-end gap-2">
                                <SiteButton
                                    type="button"
                                    variant="quiet"
                                    onClick={() => setShowingRename(false)}
                                >
                                    Cancel
                                </SiteButton>
                                <SiteButton type="submit">Save name</SiteButton>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </>
    );
}

/** Right-panel property editor for a selected piece. */
function ProductProperties({
    piece,
    product,
    onClose,
    onRotate,
    onScale,
    onDelete,
}: {
    piece: PieceState;
    product: Product;
    onClose: () => void;
    onRotate: (delta: number) => void;
    onScale: (axis: 'x' | 'y' | 'z', delta: number) => void;
    onDelete: () => void;
}) {
    const originalLength = product.length_m;
    const originalWidth = product.width_m;
    const originalHeight = product.height_m;
    const currentLength = originalLength * piece.scaleX;
    const currentWidth = originalWidth * piece.scaleZ;
    const currentHeight = originalHeight * piece.scaleY;
    const volume = currentLength * currentWidth * currentHeight;
    const hasConflict = false; // Would need to pass conflicts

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
                    aria-label="Close properties"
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

            <dl className="grid grid-cols-2 gap-3 border-y border-hairline py-3 text-sm">
                {(
                    [
                        ['Original L', originalLength],
                        ['Original W', originalWidth],
                        ['Original H', originalHeight],
                        ['Current L', currentLength],
                        ['Current W', currentWidth],
                        ['Current H', currentHeight],
                    ] as const
                ).map(([label, value]) => (
                    <div key={label}>
                        <dt className="text-umber">{label}</dt>
                        <dd className="font-medium tabular-nums">
                            {value.toFixed(2)} m
                        </dd>
                    </div>
                ))}
                <div className="col-span-2">
                    <dt className="text-umber">Volume</dt>
                    <dd className="font-medium tabular-nums">
                        {volume.toFixed(3)} m³
                    </dd>
                </div>
            </dl>

            <fieldset className="grid gap-3">
                <legend className="font-mono text-[11px] tracking-[0.16em] text-umber uppercase">
                    Position & rotation
                </legend>
                <div className="grid grid-cols-3 gap-2">
                    {(['X', 'Y', 'Z'] as const).map((axis, index) => {
                        const value = [piece.x, piece.y, piece.z][index];
                        const step = index === 1 ? 0.05 : 0.1;

                        return (
                            <label key={axis} className="grid min-w-0 gap-1">
                                <span className="text-xs text-umber">
                                    Pos {axis}
                                </span>
                                <input
                                    type="number"
                                    value={value.toFixed(2)}
                                    onChange={(event) => {
                                        const next = {
                                            ...piece,
                                            [['x', 'y', 'z'][index]]: Number(
                                                event.target.value,
                                            ),
                                        };
                                        // This would need a callback to update the scene
                                    }}
                                    step={step}
                                    className="h-9 w-full min-w-0 rounded-[6px] border border-hairline bg-canvas px-2 text-right text-sm tabular-nums focus:border-espresso/60 focus:outline-none"
                                />
                            </label>
                        );
                    })}
                </div>
                <label className="grid gap-1">
                    <span className="text-xs text-umber">Rotation (Y)</span>
                    <div className="flex items-center gap-2">
                        <SiteButton
                            variant="light"
                            scale="md"
                            onClick={() => onRotate(-Math.PI / 2)}
                            aria-label="Turn -90°"
                        >
                            <RotateCcw
                                className="size-4 -rotate-90"
                                aria-hidden="true"
                            />
                        </SiteButton>
                        <input
                            type="number"
                            value={piece.rotation.toFixed(1)}
                            step={5}
                            className="h-9 w-full min-w-0 flex-1 rounded-[6px] border border-hairline bg-canvas px-2 text-right text-sm tabular-nums focus:border-espresso/60 focus:outline-none"
                        />
                        <SiteButton
                            variant="light"
                            scale="md"
                            onClick={() => onRotate(Math.PI / 2)}
                            aria-label="Turn +90°"
                        >
                            <RotateCcw className="size-4" aria-hidden="true" />
                        </SiteButton>
                    </div>
                </label>
            </fieldset>

            <fieldset className="grid gap-3">
                <legend className="font-mono text-[11px] tracking-[0.16em] text-umber uppercase">
                    Scale
                </legend>
                <div className="grid grid-cols-3 gap-2">
                    {(['L', 'W', 'H'] as const).map((axis, index) => {
                        const value = [
                            piece.scaleX,
                            piece.scaleY,
                            piece.scaleZ,
                        ][index];

                        return (
                            <label key={axis} className="grid min-w-0 gap-1">
                                <span className="text-xs text-umber">
                                    Scale {axis}
                                </span>
                                <input
                                    type="number"
                                    value={value.toFixed(2)}
                                    onChange={(event) => {
                                        const delta =
                                            Number(event.target.value) - value;
                                        onScale(
                                            ['x', 'y', 'z'][index] as
                                                | 'x'
                                                | 'y'
                                                | 'z',
                                            delta,
                                        );
                                    }}
                                    step={0.05}
                                    min={0.1}
                                    max={10}
                                    className="h-9 w-full min-w-0 rounded-[6px] border border-hairline bg-canvas px-2 text-right text-sm tabular-nums focus:border-espresso/60 focus:outline-none"
                                />
                            </label>
                        );
                    })}
                </div>
            </fieldset>

            {hasConflict && (
                <p className="flex items-center gap-2 rounded-[6px] bg-warning/10 px-3 py-2 text-sm text-warning">
                    <X className="size-4" aria-hidden="true" />
                    Overlaps another piece or passes a wall.
                </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-4">
                <div className="flex items-center gap-2">
                    <SiteButton
                        variant="light"
                        scale="md"
                        onClick={() => onRotate(-Math.PI / 2)}
                        aria-label="Turn -90°"
                    >
                        <RotateCcw
                            className="size-4 -rotate-90"
                            aria-hidden="true"
                        />
                    </SiteButton>
                    <SiteButton
                        variant="light"
                        scale="md"
                        onClick={() => onRotate(Math.PI / 2)}
                        aria-label="Turn +90°"
                    >
                        <RotateCcw className="size-4" aria-hidden="true" />
                    </SiteButton>
                </div>
                <SiteButton
                    type="button"
                    variant="outline"
                    onClick={onDelete}
                    className="text-warning hover:bg-warning/10"
                >
                    <Trash2 className="size-4" aria-hidden="true" />
                    Delete
                </SiteButton>
            </div>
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
