import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    ArrowRight,
    Box,
    CheckCircle2,
    Eye,
    EyeOff,
    Pencil,
    Plus,
    Store,
    Trash2,
    TrendingUp,
} from 'lucide-react';
import { useState } from 'react';
import { deleteProduct } from '@/components/provider/delete-product';
import GettingStarted from '@/components/provider/getting-started';
import StatusBadge from '@/components/provider/status-badge';
import { SiteLink } from '@/components/site/site-button';
import { Eyebrow, display } from '@/components/site/site-text';
import EmptyState from '@/components/studio/empty-state';
import {
    ConditionBadge,
    SampleBadge,
} from '@/components/studio/product-badges';
import ModelThumbnail from '@/components/three/model-thumbnail';
import { greeting } from '@/lib/greeting';
import { formatMoney } from '@/lib/money';
import { cn } from '@/lib/utils';
import { marketplace } from '@/routes';
import { create, edit, index } from '@/routes/provider/products';
import {
    destroy as unpublish,
    store as publish,
} from '@/routes/provider/products/publication';
import type { Product } from '@/types';

type AttentionItem = {
    product_id: number;
    name: string;
    issue: string;
    action: string;
    href: string;
    tone: 'warning' | 'brand' | 'muted';
};

type TopPiece = {
    id: number;
    name: string;
    placements: number;
    href: string;
};

type Props = {
    stats: {
        total: number;
        published: number;
        draft: number;
        placements: number;
        rooms: number;
        liveValue: number;
    };
    attention: AttentionItem[];
    topPlaced: TopPiece[];
    products: Product[];
};

type Filter = 'all' | 'published' | 'draft';

const plural = (count: number, word: string) =>
    `${count} ${word}${count === 1 ? '' : 's'}`;

/** Mono caption used above every panel on this page. */
function PanelLabel({ id, children }: { id?: string; children: string }) {
    return (
        <h2
            id={id}
            className="font-mono text-[11px] tracking-[0.16em] text-umber uppercase"
        >
            {children}
        </h2>
    );
}

export default function ProviderDashboard({
    stats,
    attention,
    topPlaced,
    products,
}: Props) {
    const { auth, providerGuide } = usePage().props;
    const firstName = auth.user.name.split(' ')[0];
    const [filter, setFilter] = useState<Filter>('all');
    const [busyId, setBusyId] = useState<number | null>(null);

    const shown = products.filter(
        (product) => filter === 'all' || product.status === filter,
    );
    const mostPlacements = topPlaced[0]?.placements ?? 1;
    const tiles = [
        {
            label: 'Live pieces',
            value: stats.published,
            note: `of ${plural(stats.total, 'listing')}`,
        },
        {
            label: 'Drafts',
            value: stats.draft,
            note: stats.draft > 0 ? 'Hidden from customers' : 'Nothing waiting',
        },
        {
            label: 'Placed in rooms',
            value: stats.placements,
            note: 'Times customers added a piece',
        },
        {
            label: 'Customer rooms',
            value: stats.rooms,
            note: 'Rooms holding your pieces',
        },
    ];

    function togglePublished(product: Product) {
        const options = {
            preserveScroll: true,
            onStart: () => setBusyId(product.id),
            onFinish: () => setBusyId(null),
        };

        if (product.status === 'published') {
            router.delete(unpublish(product.id).url, options);
        } else {
            router.post(publish(product.id).url, {}, options);
        }
    }

    return (
        <>
            <Head title="Dashboard" />
            <div className="grid gap-12">
                <section className="relative isolate grid overflow-hidden rounded-[6px] bg-espresso text-paper lg:grid-cols-12">
                    <div className="grid content-end gap-6 p-8 sm:p-12 lg:col-span-7">
                        <Eyebrow className="text-paper/60">
                            Seller studio
                        </Eyebrow>
                        <h1
                            className={cn(
                                display,
                                'animate-enter text-[clamp(2.75rem,5vw,4.5rem)] leading-[0.95] motion-reduce:animate-none',
                            )}
                        >
                            {greeting()}, {firstName}.
                        </h1>
                        <p className="max-w-md text-lg leading-relaxed text-paper/70">
                            {stats.total === 0
                                ? 'List your first piece with its 3D model. Customers place it in their rooms at real size.'
                                : stats.placements > 0
                                  ? `Your pieces are in ${plural(stats.rooms, 'customer room')}. Keep listings complete so more people choose them.`
                                  : 'Your catalogue is set up. Publish pieces so customers can place them in their rooms.'}
                        </p>
                        <div className="flex flex-wrap gap-3">
                            <SiteLink
                                href={create()}
                                scale="lg"
                                data-test="add-product-button"
                            >
                                <Plus className="size-5" aria-hidden="true" />
                                Add New Product
                            </SiteLink>
                            <SiteLink
                                href={marketplace()}
                                scale="lg"
                                variant="light"
                            >
                                <Store className="size-5" aria-hidden="true" />
                                See the marketplace
                            </SiteLink>
                        </div>
                    </div>
                    <div className="grid content-end gap-6 border-t border-paper/10 p-8 sm:p-12 lg:col-span-5 lg:border-t-0 lg:border-l">
                        <div className="grid gap-2">
                            <Eyebrow className="text-paper/60">
                                Live catalogue value
                            </Eyebrow>
                            <p
                                className={cn(
                                    display,
                                    'text-5xl tabular-nums sm:text-6xl',
                                )}
                            >
                                {formatMoney(stats.liveValue)}
                            </p>
                            <p className="text-sm text-paper/60">
                                Total price of the{' '}
                                {plural(stats.published, 'piece')} customers can
                                place today.
                            </p>
                        </div>
                        <div className="grid gap-2">
                            <div className="flex justify-between text-xs text-paper/60 tabular-nums">
                                <span>Listings live</span>
                                <span>
                                    {stats.published} / {stats.total}
                                </span>
                            </div>
                            <div className="h-1.5 overflow-hidden rounded-full bg-paper/15">
                                <div
                                    className="h-full rounded-full bg-brand transition-[width] duration-700"
                                    style={{
                                        width: `${stats.total > 0 ? (stats.published / stats.total) * 100 : 0}%`,
                                    }}
                                />
                            </div>
                        </div>
                    </div>
                </section>

                {providerGuide && <GettingStarted steps={providerGuide} />}

                <dl className="grid grid-cols-2 overflow-hidden rounded-[6px] border border-hairline bg-paper lg:grid-cols-4">
                    {tiles.map((tile, index) => (
                        <div
                            key={tile.label}
                            className={cn(
                                'grid gap-1 border-hairline px-5 py-6 sm:px-8',
                                index % 2 === 1 && 'border-l',
                                index >= 2 && 'border-t lg:border-t-0',
                                index === 2 && 'lg:border-l',
                            )}
                        >
                            <dt className="font-mono text-[11px] tracking-[0.16em] text-umber uppercase">
                                {tile.label}
                            </dt>
                            <dd
                                className={cn(
                                    display,
                                    'text-5xl tabular-nums sm:text-6xl',
                                )}
                            >
                                {tile.value}
                            </dd>
                            <dd className="text-xs text-umber">{tile.note}</dd>
                        </div>
                    ))}
                </dl>

                <div className="grid gap-6 lg:grid-cols-12">
                    <section
                        aria-labelledby="attention-heading"
                        className="grid content-start gap-5 rounded-[6px] border border-hairline bg-paper p-6 sm:p-8 lg:col-span-7"
                    >
                        <div className="flex items-baseline justify-between gap-3">
                            <PanelLabel id="attention-heading">
                                Needs your attention
                            </PanelLabel>
                            {attention.length > 0 && (
                                <span className="font-mono text-xs text-umber tabular-nums">
                                    {attention.length}
                                </span>
                            )}
                        </div>
                        {attention.length === 0 ? (
                            <p className="flex items-center gap-2.5 py-6 text-sm text-umber">
                                <CheckCircle2
                                    className="size-5 shrink-0 text-brand"
                                    aria-hidden="true"
                                />
                                {stats.total === 0
                                    ? 'Nothing yet. Your listings’ to-dos appear here.'
                                    : 'Every listing is complete. Nice work.'}
                            </p>
                        ) : (
                            <ul className="grid divide-y divide-hairline">
                                {attention.map((item) => (
                                    <li
                                        key={item.product_id}
                                        className="flex items-center gap-4 py-3.5 first:pt-0 last:pb-0"
                                    >
                                        <span
                                            aria-hidden="true"
                                            className={cn(
                                                'size-2 shrink-0 rounded-full',
                                                item.tone === 'warning' &&
                                                    'bg-warning',
                                                item.tone === 'brand' &&
                                                    'bg-brand',
                                                item.tone === 'muted' &&
                                                    'bg-umber/30',
                                            )}
                                        />
                                        <div className="grid min-w-0 flex-1 gap-0.5">
                                            <span className="truncate text-sm font-medium text-espresso">
                                                {item.name}
                                            </span>
                                            <span className="text-sm text-umber">
                                                {item.issue}
                                            </span>
                                        </div>
                                        <Link
                                            href={item.href}
                                            className={cn(
                                                'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[6px] px-3 text-sm font-medium transition-colors',
                                                item.tone === 'brand'
                                                    ? 'bg-brand text-white hover:bg-brand-strong'
                                                    : 'text-espresso ring-1 ring-espresso/20 ring-inset hover:bg-espresso hover:text-paper',
                                            )}
                                        >
                                            {item.action}
                                            <ArrowRight
                                                className="size-3.5"
                                                aria-hidden="true"
                                            />
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>

                    <section
                        aria-labelledby="top-heading"
                        className="grid content-start gap-5 rounded-[6px] border border-hairline bg-paper p-6 sm:p-8 lg:col-span-5"
                    >
                        <div className="flex items-center justify-between gap-3">
                            <PanelLabel id="top-heading">
                                Most placed in rooms
                            </PanelLabel>
                            <TrendingUp
                                className="size-4 text-umber"
                                aria-hidden="true"
                            />
                        </div>
                        {topPlaced.length === 0 ? (
                            <p className="py-6 text-sm text-umber">
                                No placements yet. When customers add your
                                published pieces to their rooms, the favourites
                                rank here.
                            </p>
                        ) : (
                            <ol className="grid gap-4">
                                {topPlaced.map((piece, position) => (
                                    <li key={piece.id} className="grid gap-1.5">
                                        <div className="flex items-baseline justify-between gap-3 text-sm">
                                            <Link
                                                href={piece.href}
                                                className="flex min-w-0 items-baseline gap-2.5 hover:underline hover:decoration-hairline hover:underline-offset-4"
                                            >
                                                <span className="font-mono text-xs text-umber tabular-nums">
                                                    {String(
                                                        position + 1,
                                                    ).padStart(2, '0')}
                                                </span>
                                                <span className="truncate font-medium text-espresso">
                                                    {piece.name}
                                                </span>
                                            </Link>
                                            <span className="shrink-0 text-umber tabular-nums">
                                                {plural(
                                                    piece.placements,
                                                    'room',
                                                )}
                                            </span>
                                        </div>
                                        <div className="h-1.5 overflow-hidden rounded-full bg-sand">
                                            <div
                                                className="h-full rounded-full bg-brand"
                                                style={{
                                                    width: `${(piece.placements / mostPlacements) * 100}%`,
                                                }}
                                            />
                                        </div>
                                    </li>
                                ))}
                            </ol>
                        )}
                    </section>
                </div>

                <section
                    aria-labelledby="products-heading"
                    className="grid gap-6"
                >
                    <div className="flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-5">
                        <h2
                            id="products-heading"
                            className={cn(display, 'text-4xl')}
                        >
                            Your products
                        </h2>
                        <div className="flex flex-wrap items-center gap-4">
                            <div
                                role="group"
                                aria-label="Filter products"
                                className="inline-flex rounded-[6px] bg-paper p-1 ring-1 ring-hairline"
                            >
                                {(
                                    [
                                        ['all', 'All', stats.total],
                                        ['published', 'Live', stats.published],
                                        ['draft', 'Drafts', stats.draft],
                                    ] as const
                                ).map(([value, label, count]) => (
                                    <button
                                        key={value}
                                        type="button"
                                        onClick={() => setFilter(value)}
                                        aria-pressed={filter === value}
                                        className={cn(
                                            'inline-flex h-8 items-center gap-1.5 rounded-[4px] px-3 text-sm transition-colors',
                                            filter === value
                                                ? 'bg-espresso text-paper'
                                                : 'text-umber hover:text-espresso',
                                        )}
                                    >
                                        {label}
                                        <span className="font-mono text-xs tabular-nums opacity-70">
                                            {count}
                                        </span>
                                    </button>
                                ))}
                            </div>
                            <Link
                                href={index()}
                                className="inline-flex items-center gap-1.5 text-sm text-umber hover:text-espresso"
                            >
                                My Products
                                <ArrowRight
                                    className="size-4"
                                    aria-hidden="true"
                                />
                            </Link>
                        </div>
                    </div>

                    {products.length === 0 ? (
                        <EmptyState
                            icon={Box}
                            title="Nothing listed yet"
                            text="Add a piece with its 3D model. Customers can place it in their rooms once you publish."
                            action={
                                <SiteLink href={create()} variant="dark">
                                    <Plus
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                    Add your first product
                                </SiteLink>
                            }
                        />
                    ) : shown.length === 0 ? (
                        <p className="rounded-[6px] border border-dashed border-espresso/25 px-6 py-12 text-center text-sm text-umber">
                            No {filter === 'draft' ? 'drafts' : 'live pieces'}{' '}
                            right now.
                        </p>
                    ) : (
                        <div className="overflow-x-auto rounded-[6px] border border-hairline bg-paper">
                            <table className="w-full min-w-[52rem] text-left text-sm">
                                <thead className="border-b border-hairline font-mono text-[10px] tracking-[0.14em] text-umber uppercase">
                                    <tr>
                                        <th
                                            scope="col"
                                            className="px-5 py-3 font-normal"
                                        >
                                            Product
                                        </th>
                                        <th
                                            scope="col"
                                            className="px-5 py-3 text-right font-normal"
                                        >
                                            Price
                                        </th>
                                        <th
                                            scope="col"
                                            className="px-5 py-3 font-normal"
                                        >
                                            Status
                                        </th>
                                        <th
                                            scope="col"
                                            className="px-5 py-3 text-right font-normal"
                                        >
                                            In rooms
                                        </th>
                                        <th
                                            scope="col"
                                            className="px-5 py-3 text-right font-normal"
                                        >
                                            <span className="sr-only">
                                                Actions
                                            </span>
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-hairline">
                                    {shown.map((product) => {
                                        const isLive =
                                            product.status === 'published';

                                        return (
                                            <tr
                                                key={product.id}
                                                className="transition-colors hover:bg-canvas/60"
                                            >
                                                <td className="px-5 py-3">
                                                    <div className="flex items-center gap-3">
                                                        <ModelThumbnail
                                                            url={
                                                                product.model_url
                                                            }
                                                            imageUrl={
                                                                product.thumbnail_url
                                                            }
                                                            size={{
                                                                length: product.length_m,
                                                                width: product.width_m,
                                                                height: product.height_m,
                                                            }}
                                                            alt=""
                                                            className="size-14 shrink-0 rounded-[4px] [&_span]:hidden"
                                                        />
                                                        <span className="grid min-w-0 gap-1">
                                                            <Link
                                                                href={edit(
                                                                    product.id,
                                                                )}
                                                                className="truncate font-medium hover:underline hover:underline-offset-4"
                                                            >
                                                                {product.name}
                                                            </Link>
                                                            <span className="flex flex-wrap items-center gap-1.5 text-xs text-umber">
                                                                <ConditionBadge
                                                                    product={
                                                                        product
                                                                    }
                                                                />
                                                                {
                                                                    product.category_label
                                                                }
                                                                {product.is_sample && (
                                                                    <SampleBadge />
                                                                )}
                                                            </span>
                                                        </span>
                                                    </div>
                                                </td>
                                                <td className="px-5 py-3 text-right font-medium tabular-nums">
                                                    {formatMoney(product.price)}
                                                </td>
                                                <td className="px-5 py-3">
                                                    <StatusBadge
                                                        status={product.status}
                                                    />
                                                </td>
                                                <td className="px-5 py-3 text-right text-umber tabular-nums">
                                                    {product.placements_count ??
                                                        0}
                                                </td>
                                                <td className="px-5 py-3">
                                                    <div className="flex justify-end gap-1">
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                togglePublished(
                                                                    product,
                                                                )
                                                            }
                                                            disabled={
                                                                busyId ===
                                                                    product.id ||
                                                                (!isLive &&
                                                                    !product.model_url)
                                                            }
                                                            className="inline-flex h-9 items-center gap-1.5 rounded-[6px] px-3 text-espresso hover:bg-espresso/[0.06] disabled:cursor-not-allowed disabled:text-umber/40 disabled:hover:bg-transparent"
                                                            data-test={`toggle-publish-${product.id}`}
                                                        >
                                                            {isLive ? (
                                                                <EyeOff
                                                                    className="size-3.5"
                                                                    aria-hidden="true"
                                                                />
                                                            ) : (
                                                                <Eye
                                                                    className="size-3.5"
                                                                    aria-hidden="true"
                                                                />
                                                            )}
                                                            {isLive
                                                                ? 'Unpublish'
                                                                : 'Publish'}
                                                            <span className="sr-only">
                                                                {product.name}
                                                            </span>
                                                        </button>
                                                        <Link
                                                            href={edit(
                                                                product.id,
                                                            )}
                                                            className="inline-flex h-9 items-center gap-1.5 rounded-[6px] px-3 text-espresso hover:bg-espresso/[0.06]"
                                                        >
                                                            <Pencil
                                                                className="size-3.5"
                                                                aria-hidden="true"
                                                            />
                                                            Edit
                                                            <span className="sr-only">
                                                                {product.name}
                                                            </span>
                                                        </Link>
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                deleteProduct(
                                                                    product,
                                                                )
                                                            }
                                                            className="inline-flex h-9 items-center gap-1.5 rounded-[6px] px-3 text-warning hover:bg-warning/10"
                                                        >
                                                            <Trash2
                                                                className="size-3.5"
                                                                aria-hidden="true"
                                                            />
                                                            Delete
                                                            <span className="sr-only">
                                                                {product.name}
                                                            </span>
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>
            </div>
        </>
    );
}
