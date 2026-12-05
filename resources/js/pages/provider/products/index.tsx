import { Head, Link, router } from '@inertiajs/react';
import {
    ArrowUpRight,
    Box,
    Check,
    ChevronDown,
    CircleAlert,
    Eye,
    EyeOff,
    Pencil,
    Plus,
    Search,
    SearchX,
    Sofa,
    Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { deleteProduct } from '@/components/provider/delete-product';
import StatusBadge from '@/components/provider/status-badge';
import { SiteButton, SiteLink } from '@/components/site/site-button';
import { Eyebrow, display } from '@/components/site/site-text';
import EmptyState from '@/components/studio/empty-state';
import {
    ConditionBadge,
    SampleBadge,
} from '@/components/studio/product-badges';
import ModelThumbnail from '@/components/three/model-thumbnail';
import { formatMoney, formatSize } from '@/lib/money';
import { cn } from '@/lib/utils';
import { marketplace } from '@/routes';
import { create, edit } from '@/routes/provider/products';
import {
    destroy as unpublish,
    store as publish,
} from '@/routes/provider/products/publication';
import type { Product } from '@/types';

type StatusFilter = 'all' | 'published' | 'draft' | 'attention';
type Sort = 'newest' | 'price-low' | 'price-high' | 'placed' | 'name';

const SORTS: { value: Sort; label: string }[] = [
    { value: 'newest', label: 'Newest first' },
    { value: 'placed', label: 'Most placed' },
    { value: 'price-low', label: 'Price: low to high' },
    { value: 'price-high', label: 'Price: high to low' },
    { value: 'name', label: 'Name: A to Z' },
];

/** Descriptions shorter than this read as unfinished, as on the dashboard. */
const SHORT_DESCRIPTION = 40;

type ListingCheck = { label: string; done: boolean; fix: string };

/** What makes a listing complete, in the order a provider fixes them. */
function listingChecks(product: Product): ListingCheck[] {
    return [
        {
            label: '3D model',
            done: product.model_url !== null,
            fix: 'Upload its 3D model',
        },
        {
            label: 'Listing picture',
            done: product.thumbnail_url !== null,
            fix: 'Check its size and save',
        },
        {
            label: 'Description',
            done: (product.description ?? '').length >= SHORT_DESCRIPTION,
            fix: 'Add materials and finish',
        },
        {
            label: 'Wear notes',
            done: !product.is_second_hand || Boolean(product.defect_notes),
            fix: 'Note any wear for buyers',
        },
        {
            label: 'Published',
            done: product.status === 'published',
            fix: 'Publish it',
        },
    ];
}

function plural(count: number, word: string): string {
    return `${count} ${word}${count === 1 ? '' : 's'}`;
}

const selectClasses =
    'h-10 w-full appearance-none rounded-[6px] border border-hairline bg-paper pr-9 pl-3 text-sm text-espresso hover:border-espresso/30 focus:border-espresso/60 focus:shadow-[0_0_0_3px_rgb(180_83_42/0.12)] focus:outline-none';

export default function ProductIndex({ products }: { products: Product[] }) {
    const [search, setSearch] = useState('');
    const [status, setStatus] = useState<StatusFilter>('all');
    const [category, setCategory] = useState('');
    const [sort, setSort] = useState<Sort>('newest');
    const [busyId, setBusyId] = useState<number | null>(null);

    const checks = useMemo(
        () => new Map(products.map((p) => [p.id, listingChecks(p)])),
        [products],
    );
    const needsWork = (product: Product) =>
        (checks.get(product.id) ?? []).slice(0, 4).some((check) => !check.done);

    const counts = {
        all: products.length,
        published: products.filter((p) => p.status === 'published').length,
        draft: products.filter((p) => p.status === 'draft').length,
        attention: products.filter(needsWork).length,
    };
    const placements = products.reduce(
        (sum, p) => sum + (p.placements_count ?? 0),
        0,
    );
    const categories = [
        ...new Map(products.map((p) => [p.category, p.category_label])),
    ].sort((a, b) => a[1].localeCompare(b[1]));

    const term = search.trim().toLowerCase();
    const shown = products
        .filter(
            (product) =>
                (status === 'all' ||
                    (status === 'attention'
                        ? needsWork(product)
                        : product.status === status)) &&
                (category === '' || product.category === category) &&
                (term === '' ||
                    [product.name, product.brand, product.category_label]
                        .filter(Boolean)
                        .some((text) => text!.toLowerCase().includes(term))),
        )
        .sort((a, b) => {
            switch (sort) {
                case 'price-low':
                    return a.price - b.price;
                case 'price-high':
                    return b.price - a.price;
                case 'placed':
                    return (
                        (b.placements_count ?? 0) - (a.placements_count ?? 0)
                    );
                case 'name':
                    return a.name.localeCompare(b.name);
                default:
                    return 0;
            }
        });
    const isFiltered = term !== '' || status !== 'all' || category !== '';

    function clearFilters() {
        setSearch('');
        setStatus('all');
        setCategory('');
    }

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

    const summary = [
        { label: 'Live', value: counts.published },
        { label: 'Drafts', value: counts.draft },
        { label: 'Need work', value: counts.attention },
        { label: 'Placed in rooms', value: placements },
    ];

    return (
        <>
            <Head title="My products" />
            <div className="grid gap-10">
                <header className="grid gap-8 border-b border-hairline pb-8">
                    <div className="flex flex-wrap items-end justify-between gap-6">
                        <div className="grid gap-4">
                            <Eyebrow className="text-umber">
                                Seller studio
                            </Eyebrow>
                            <h1 className={cn(display, 'text-5xl lg:text-6xl')}>
                                My products
                            </h1>
                            <p className="max-w-xl text-umber">
                                Every piece you sell, with what each one still
                                needs before customers see it at its best.
                            </p>
                        </div>
                        <SiteLink href={create()} scale="lg">
                            <Plus className="size-4" aria-hidden="true" />
                            Add a product
                        </SiteLink>
                    </div>

                    {products.length > 0 && (
                        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-[6px] border border-hairline bg-hairline sm:grid-cols-4">
                            {summary.map((item) => (
                                <div
                                    key={item.label}
                                    className="grid gap-1 bg-paper px-5 py-4"
                                >
                                    <dt className="font-mono text-[11px] tracking-[0.16em] text-umber uppercase">
                                        {item.label}
                                    </dt>
                                    <dd
                                        className={cn(
                                            display,
                                            'text-3xl tabular-nums',
                                        )}
                                    >
                                        {item.value}
                                    </dd>
                                </div>
                            ))}
                        </dl>
                    )}
                </header>

                {products.length === 0 ? (
                    <EmptyState
                        icon={Box}
                        title="Nothing listed yet"
                        text="Add your first piece with its 3D model. Customers see it once you publish."
                        action={
                            <SiteLink href={create()} variant="dark">
                                <Plus className="size-4" aria-hidden="true" />
                                Add your first product
                            </SiteLink>
                        }
                    />
                ) : (
                    <section
                        aria-labelledby="products-heading"
                        className="grid gap-6"
                    >
                        <h2 id="products-heading" className="sr-only">
                            Your listings
                        </h2>

                        <div className="grid gap-3 rounded-[6px] border border-hairline bg-paper p-3 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
                            <div className="flex min-w-0 flex-wrap items-center gap-3">
                                <div className="relative min-w-0 flex-1 basis-56">
                                    <Search
                                        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-umber/70"
                                        aria-hidden="true"
                                    />
                                    <input
                                        type="search"
                                        value={search}
                                        onChange={(event) =>
                                            setSearch(event.target.value)
                                        }
                                        placeholder="Search name, brand or type…"
                                        aria-label="Search your products"
                                        className="h-10 w-full rounded-[6px] border border-hairline bg-canvas pr-3 pl-9 text-sm placeholder:text-umber/45 hover:border-espresso/30 focus:border-espresso/60 focus:shadow-[0_0_0_3px_rgb(180_83_42/0.12)] focus:outline-none"
                                        data-test="product-search"
                                    />
                                </div>
                                <div
                                    role="group"
                                    aria-label="Show"
                                    className="inline-flex flex-wrap rounded-[6px] bg-canvas p-1 ring-1 ring-hairline"
                                >
                                    {(
                                        [
                                            ['all', 'All'],
                                            ['published', 'Live'],
                                            ['draft', 'Drafts'],
                                            ['attention', 'Need work'],
                                        ] as const
                                    ).map(([value, label]) => (
                                        <button
                                            key={value}
                                            type="button"
                                            onClick={() => setStatus(value)}
                                            aria-pressed={status === value}
                                            className={cn(
                                                'inline-flex h-8 items-center gap-1.5 rounded-[4px] px-3 text-sm whitespace-nowrap transition-colors',
                                                status === value
                                                    ? 'bg-espresso text-paper'
                                                    : 'text-umber hover:text-espresso',
                                            )}
                                        >
                                            {label}
                                            <span className="font-mono text-xs tabular-nums opacity-70">
                                                {counts[value]}
                                            </span>
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-3 lg:flex">
                                <label className="relative min-w-0 lg:w-44">
                                    <span className="sr-only">Category</span>
                                    <select
                                        value={category}
                                        onChange={(event) =>
                                            setCategory(event.target.value)
                                        }
                                        className={selectClasses}
                                    >
                                        <option value="">All types</option>
                                        {categories.map(([value, label]) => (
                                            <option key={value} value={value}>
                                                {label}
                                            </option>
                                        ))}
                                    </select>
                                    <ChevronDown
                                        className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-umber/70"
                                        aria-hidden="true"
                                    />
                                </label>
                                <label className="relative min-w-0 lg:w-48">
                                    <span className="sr-only">Sort by</span>
                                    <select
                                        value={sort}
                                        onChange={(event) =>
                                            setSort(event.target.value as Sort)
                                        }
                                        className={selectClasses}
                                    >
                                        {SORTS.map((option) => (
                                            <option
                                                key={option.value}
                                                value={option.value}
                                            >
                                                {option.label}
                                            </option>
                                        ))}
                                    </select>
                                    <ChevronDown
                                        className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-umber/70"
                                        aria-hidden="true"
                                    />
                                </label>
                            </div>
                        </div>

                        <p
                            aria-live="polite"
                            className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-umber tabular-nums"
                        >
                            Showing {shown.length} of{' '}
                            {plural(products.length, 'product')}
                            {isFiltered && (
                                <button
                                    type="button"
                                    onClick={clearFilters}
                                    className="text-brand-strong underline decoration-brand/30 underline-offset-4 hover:decoration-brand"
                                >
                                    Clear filters
                                </button>
                            )}
                        </p>

                        {shown.length === 0 ? (
                            <EmptyState
                                icon={SearchX}
                                title="No matches"
                                text="Nothing you sell fits these filters. Try another word or show everything."
                                action={
                                    <SiteButton
                                        type="button"
                                        variant="outline"
                                        onClick={clearFilters}
                                    >
                                        Show all products
                                    </SiteButton>
                                }
                            />
                        ) : (
                            <ul className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
                                {shown.map((product) => (
                                    <ProductTile
                                        key={product.id}
                                        product={product}
                                        checks={checks.get(product.id) ?? []}
                                        isBusy={busyId === product.id}
                                        onToggle={() =>
                                            togglePublished(product)
                                        }
                                    />
                                ))}
                            </ul>
                        )}
                    </section>
                )}
            </div>
        </>
    );
}

function ProductTile({
    product,
    checks,
    isBusy,
    onToggle,
}: {
    product: Product;
    checks: ListingCheck[];
    isBusy: boolean;
    onToggle: () => void;
}) {
    const isLive = product.status === 'published';
    const done = checks.filter((check) => check.done).length;
    const nextFix = checks.find((check) => !check.done) ?? null;
    const placements = product.placements_count ?? 0;

    return (
        <li
            className="group grid grid-rows-[auto_1fr_auto] overflow-hidden rounded-[6px] border border-hairline bg-paper transition-shadow hover:shadow-[0_12px_32px_-18px_rgb(43_33_24/0.35)]"
            data-test={`product-tile-${product.id}`}
        >
            <Link
                href={edit(product.id)}
                className="relative block overflow-hidden"
                tabIndex={-1}
                aria-hidden="true"
            >
                <ModelThumbnail
                    url={product.model_url}
                    imageUrl={product.thumbnail_url}
                    size={{
                        length: product.length_m,
                        width: product.width_m,
                        height: product.height_m,
                    }}
                    alt={`3D model of ${product.name}`}
                    className="aspect-[4/3] transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03] motion-reduce:transition-none"
                />
                <span className="absolute top-3 left-3 flex gap-1.5">
                    <StatusBadge
                        status={product.status}
                        className="bg-paper/90 backdrop-blur"
                    />
                    {product.is_sample && <SampleBadge />}
                </span>
                {placements > 0 && (
                    <span className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-espresso/85 px-2.5 py-1 text-xs text-paper tabular-nums backdrop-blur">
                        <Sofa className="size-3.5" aria-hidden="true" />
                        In {plural(placements, 'room')}
                    </span>
                )}
            </Link>

            <div className="grid content-start gap-4 p-5">
                <div className="grid gap-1.5">
                    <div className="flex items-baseline justify-between gap-4">
                        <h3 className="min-w-0 font-serif text-2xl leading-tight">
                            <Link
                                href={edit(product.id)}
                                className="hover:underline hover:decoration-hairline hover:underline-offset-4 focus-visible:ring-2 focus-visible:ring-brand/50 focus-visible:outline-none"
                            >
                                {product.name}
                            </Link>
                        </h3>
                        <span className="shrink-0 font-medium tabular-nums">
                            {formatMoney(product.price)}
                        </span>
                    </div>
                    <p className="flex flex-wrap items-center gap-2 text-sm text-umber">
                        <ConditionBadge product={product} />
                        {[product.brand, product.category_label]
                            .filter(Boolean)
                            .join(' · ')}
                    </p>
                    <p className="text-xs text-umber/80 tabular-nums">
                        {formatSize(
                            product.length_m,
                            product.width_m,
                            product.height_m,
                        )}
                    </p>
                </div>

                <div className="grid gap-2 rounded-[6px] bg-canvas p-3">
                    <div className="flex items-center justify-between gap-3">
                        <span className="font-mono text-[10px] tracking-[0.14em] text-umber uppercase">
                            Listing health
                        </span>
                        <span className="font-mono text-xs text-espresso tabular-nums">
                            {done}/{checks.length}
                        </span>
                    </div>
                    <span
                        className="grid gap-1"
                        style={{
                            gridTemplateColumns: `repeat(${checks.length}, minmax(0, 1fr))`,
                        }}
                        role="img"
                        aria-label={`${done} of ${checks.length} listing checks done: ${checks
                            .map(
                                (check) =>
                                    `${check.label} ${check.done ? 'done' : 'missing'}`,
                            )
                            .join(', ')}`}
                    >
                        {checks.map((check) => (
                            <span
                                key={check.label}
                                title={check.label}
                                className={cn(
                                    'h-1 rounded-full',
                                    check.done ? 'bg-brand' : 'bg-sand',
                                )}
                            />
                        ))}
                    </span>
                    {nextFix ? (
                        <p className="flex items-start gap-1.5 text-sm text-umber">
                            <CircleAlert
                                className={cn(
                                    'mt-0.5 size-4 shrink-0',
                                    nextFix.label === '3D model'
                                        ? 'text-warning'
                                        : 'text-brand',
                                )}
                                aria-hidden="true"
                            />
                            <span>
                                <span className="font-medium text-espresso">
                                    {nextFix.label}:
                                </span>{' '}
                                {nextFix.fix}.
                            </span>
                        </p>
                    ) : (
                        <p className="flex items-center gap-1.5 text-sm text-brand-strong">
                            <Check
                                className="size-4 shrink-0"
                                aria-hidden="true"
                            />
                            Complete and live for customers.
                        </p>
                    )}
                </div>
            </div>

            <div className="flex flex-wrap items-center gap-1 border-t border-hairline px-3 py-2 text-sm">
                <button
                    type="button"
                    onClick={onToggle}
                    disabled={isBusy || (!isLive && !product.model_url)}
                    title={
                        !isLive && !product.model_url
                            ? 'Upload a 3D model before publishing'
                            : undefined
                    }
                    className={cn(
                        'inline-flex h-9 items-center gap-1.5 rounded-[6px] px-3 transition-colors disabled:cursor-not-allowed disabled:text-umber/40 disabled:hover:bg-transparent',
                        isLive
                            ? 'text-espresso hover:bg-espresso/[0.06]'
                            : 'font-medium text-brand-strong hover:bg-brand/10',
                    )}
                    data-test={`toggle-publish-${product.id}`}
                >
                    {isLive ? (
                        <EyeOff className="size-3.5" aria-hidden="true" />
                    ) : (
                        <Eye className="size-3.5" aria-hidden="true" />
                    )}
                    {isLive ? 'Unpublish' : 'Publish'}
                    <span className="sr-only">{product.name}</span>
                </button>
                <Link
                    href={edit(product.id)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-[6px] px-3 text-espresso hover:bg-espresso/[0.06]"
                >
                    <Pencil className="size-3.5" aria-hidden="true" />
                    Edit
                    <span className="sr-only">{product.name}</span>
                </Link>
                {isLive && (
                    <Link
                        href={marketplace({
                            query: { search: product.name },
                        })}
                        className="inline-flex h-9 items-center gap-1.5 rounded-[6px] px-3 text-espresso hover:bg-espresso/[0.06]"
                    >
                        <ArrowUpRight className="size-3.5" aria-hidden="true" />
                        View
                        <span className="sr-only">
                            {product.name} in the marketplace
                        </span>
                    </Link>
                )}
                <button
                    type="button"
                    onClick={() => deleteProduct(product)}
                    className="ml-auto inline-flex h-9 items-center gap-1.5 rounded-[6px] px-3 text-warning hover:bg-warning/10"
                >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                    Delete
                    <span className="sr-only">{product.name}</span>
                </button>
            </div>
        </li>
    );
}
