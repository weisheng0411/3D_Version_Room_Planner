import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    Box,
    LayoutGrid,
    Plus,
    Ruler,
    Search,
    Store,
    Wallet,
    X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { FormEvent } from 'react';
import { useState } from 'react';
import { SiteButton, SiteLink } from '@/components/site/site-button';
import { SelectField } from '@/components/site/site-field';
import EmptyState from '@/components/studio/empty-state';
import PageHeader from '@/components/studio/page-header';
import ProductCard from '@/components/studio/product-card';
import { categoryIcon } from '@/lib/category-icons';
import { cn } from '@/lib/utils';
import { marketplace } from '@/routes';
import { create as createProject } from '@/routes/customer/projects';
import { store as addItem } from '@/routes/customer/projects/items';
import type { Option, Product } from '@/types';

type Filters = {
    search: string | null;
    category: string | null;
    condition: string | null;
};

type Props = {
    products: Product[];
    pagination: {
        current: number;
        last: number;
        total: number;
        previous: string | null;
        next: string | null;
    };
    filters: Filters;
    categories: Option[];
    conditions: Option[];
    projects: { id: number; name: string }[];
};

function AddToProject({
    product,
    projects,
}: {
    product: Product;
    projects: Props['projects'];
}) {
    const [projectId, setProjectId] = useState(
        projects[0] ? String(projects[0].id) : '',
    );
    const [isBusy, setIsBusy] = useState(false);
    const selectId = `add-${product.id}`;

    if (projects.length === 0) {
        return (
            <SiteLink
                href={createProject()}
                variant="outline"
                className="w-full"
            >
                <Plus className="size-4" aria-hidden="true" />
                Create a project to add this
            </SiteLink>
        );
    }

    return (
        <div className="flex gap-2">
            <label htmlFor={selectId} className="sr-only">
                Project to add {product.name} to
            </label>
            <select
                id={selectId}
                value={projectId}
                onChange={(event) => setProjectId(event.target.value)}
                className="h-11 min-w-0 flex-1 rounded-[6px] border border-hairline bg-paper px-3 text-sm focus:border-espresso/60 focus:outline-none"
            >
                {projects.map((project) => (
                    <option key={project.id} value={project.id}>
                        {project.name}
                    </option>
                ))}
            </select>
            <SiteButton
                type="button"
                variant="dark"
                isLoading={isBusy}
                onClick={() =>
                    router.post(
                        addItem(Number(projectId)).url,
                        { product_id: product.id },
                        {
                            preserveScroll: true,
                            onStart: () => setIsBusy(true),
                            onFinish: () => setIsBusy(false),
                        },
                    )
                }
                data-test={`add-to-project-${product.id}`}
            >
                <Plus className="size-4" aria-hidden="true" />
                Add to project
            </SiteButton>
        </div>
    );
}

const HOW_IT_WORKS: { icon: LucideIcon; title: string; text: string }[] = [
    {
        icon: Box,
        title: 'Every piece is a 3D model',
        text: 'Turn it around right here before you decide.',
    },
    {
        icon: Ruler,
        title: 'At its real size',
        text: 'Placed in your room, it shows whether it truly fits.',
    },
    {
        icon: Wallet,
        title: 'Priced into your budget',
        text: 'Your room keeps a running total as you add pieces.',
    },
];

/** A removable pill for one active search or filter. */
function FilterPill({
    label,
    onClear,
}: {
    label: string;
    onClear: () => void;
}) {
    return (
        <button
            type="button"
            onClick={onClear}
            aria-label={`Remove filter: ${label}`}
            className="inline-flex h-8 items-center gap-1.5 rounded-full bg-espresso/[0.06] pr-2.5 pl-3 text-sm text-espresso transition-colors hover:bg-espresso/[0.1]"
        >
            {label}
            <X className="size-3.5 text-umber" aria-hidden="true" />
        </button>
    );
}

export default function Marketplace({
    products,
    pagination,
    filters,
    categories,
    conditions,
    projects,
}: Props) {
    const { auth } = usePage().props;
    const isCustomer = auth.user?.role === 'customer';
    const [search, setSearch] = useState(filters.search ?? '');
    const [previewingId, setPreviewingId] = useState<number | null>(null);

    function filter(changes: Partial<Filters>) {
        const query = Object.fromEntries(
            Object.entries({ ...filters, ...changes }).filter(
                ([, value]) => value,
            ),
        );

        router.get(marketplace({ query }).url, {}, { preserveScroll: true });
    }

    function submitSearch(event: FormEvent) {
        event.preventDefault();
        filter({ search: search.trim() || null });
    }

    const isFiltered = Boolean(
        filters.search || filters.category || filters.condition,
    );

    return (
        <>
            <Head title="Marketplace" />
            <div className="grid gap-10">
                <PageHeader
                    eyebrow="Product marketplace"
                    title="Real pieces, real sizes"
                    description={`${pagination.total} published ${pagination.total === 1 ? 'piece' : 'pieces'}, each with its own 3D model scaled to its real size.`}
                />

                <ol className="grid overflow-hidden rounded-[6px] border border-hairline bg-paper sm:grid-cols-3">
                    {HOW_IT_WORKS.map(({ icon: Icon, title, text }, index) => (
                        <li
                            key={title}
                            className={cn(
                                'flex items-start gap-4 p-5',
                                index > 0 &&
                                    'border-t border-hairline sm:border-t-0 sm:border-l',
                            )}
                        >
                            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand/10 text-brand">
                                <Icon className="size-5" aria-hidden="true" />
                            </span>
                            <span className="grid gap-0.5">
                                <span className="text-sm font-medium text-espresso">
                                    {title}
                                </span>
                                <span className="text-sm text-umber">
                                    {text}
                                </span>
                            </span>
                        </li>
                    ))}
                </ol>

                <div className="grid gap-5">
                    <div className="grid gap-4 lg:grid-cols-[2fr_1fr] lg:items-end">
                        <form
                            onSubmit={submitSearch}
                            role="search"
                            className="grid gap-2"
                        >
                            <label
                                htmlFor="search"
                                className="text-sm font-medium text-espresso"
                            >
                                Search by name or brand
                            </label>
                            <div className="flex gap-2">
                                <div className="relative flex-1">
                                    <Search
                                        className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-umber"
                                        aria-hidden="true"
                                    />
                                    <input
                                        id="search"
                                        type="search"
                                        value={search}
                                        onChange={(event) =>
                                            setSearch(event.target.value)
                                        }
                                        placeholder="Sofa, oak, Planova…"
                                        className="h-12 w-full rounded-[6px] border border-hairline bg-paper pr-4 pl-11 text-[15px] placeholder:text-umber/45 hover:border-espresso/30 focus:border-espresso/60 focus:shadow-[0_0_0_3px_rgb(180_83_42/0.12)] focus:outline-none"
                                    />
                                </div>
                                <SiteButton
                                    type="submit"
                                    variant="dark"
                                    className="h-12"
                                >
                                    Search
                                </SiteButton>
                            </div>
                        </form>
                        <SelectField
                            id="condition"
                            label="Condition"
                            value={filters.condition ?? ''}
                            onChange={(event) =>
                                filter({
                                    condition: event.target.value || null,
                                })
                            }
                            options={[
                                { value: '', label: 'New and second-hand' },
                                ...conditions,
                            ]}
                        />
                    </div>

                    <div
                        role="group"
                        aria-label="Category"
                        className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
                    >
                        {[{ value: '', label: 'All' }, ...categories].map(
                            (category) => {
                                const isActive =
                                    (filters.category ?? '') === category.value;
                                const Icon = category.value
                                    ? categoryIcon(category.value)
                                    : LayoutGrid;

                                return (
                                    <button
                                        key={category.value || 'all'}
                                        type="button"
                                        onClick={() =>
                                            filter({
                                                category:
                                                    category.value || null,
                                            })
                                        }
                                        aria-pressed={isActive}
                                        className={cn(
                                            'inline-flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors',
                                            isActive
                                                ? 'border-espresso bg-espresso text-paper'
                                                : 'border-hairline bg-paper text-umber hover:border-espresso/30 hover:text-espresso',
                                        )}
                                        data-test={`category-${category.value || 'all'}`}
                                    >
                                        <Icon
                                            className="size-4"
                                            aria-hidden="true"
                                        />
                                        {category.label}
                                    </button>
                                );
                            },
                        )}
                    </div>

                    <div className="flex min-h-8 flex-wrap items-center gap-2 text-sm text-umber">
                        <span className="tabular-nums">
                            {pagination.total}{' '}
                            {pagination.total === 1 ? 'piece' : 'pieces'}
                            {isFiltered ? ' match' : ''}
                        </span>
                        {filters.search && (
                            <FilterPill
                                label={`“${filters.search}”`}
                                onClear={() => {
                                    setSearch('');
                                    filter({ search: null });
                                }}
                            />
                        )}
                        {filters.category && (
                            <FilterPill
                                label={
                                    categories.find(
                                        (option) =>
                                            option.value === filters.category,
                                    )?.label ?? filters.category
                                }
                                onClear={() => filter({ category: null })}
                            />
                        )}
                        {filters.condition && (
                            <FilterPill
                                label={
                                    conditions.find(
                                        (option) =>
                                            option.value === filters.condition,
                                    )?.label ?? filters.condition
                                }
                                onClear={() => filter({ condition: null })}
                            />
                        )}
                        {isFiltered && (
                            <Link
                                href={marketplace()}
                                onClick={() => setSearch('')}
                                className="ml-1 font-medium text-brand-strong underline-offset-4 hover:underline"
                            >
                                Clear all
                            </Link>
                        )}
                    </div>
                </div>

                {products.length === 0 ? (
                    <EmptyState
                        icon={Store}
                        title={
                            isFiltered
                                ? 'Nothing matches'
                                : 'Nothing listed yet'
                        }
                        text={
                            isFiltered
                                ? 'Try another search, category or condition.'
                                : 'Sellers are still adding their pieces. Check back soon.'
                        }
                        action={
                            isFiltered && (
                                <Link
                                    href={marketplace()}
                                    onClick={() => setSearch('')}
                                    className="text-sm font-medium text-brand-strong underline underline-offset-4"
                                >
                                    Clear search and filters
                                </Link>
                            )
                        }
                    />
                ) : (
                    <ul className="grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                        {products.map((product) => (
                            <li key={product.id} className="grid">
                                <ProductCard
                                    product={product}
                                    inlinePreview
                                    showingModel={previewingId === product.id}
                                    onPreview={() =>
                                        setPreviewingId((id) =>
                                            id === product.id
                                                ? null
                                                : product.id,
                                        )
                                    }
                                >
                                    {isCustomer && (
                                        <AddToProject
                                            product={product}
                                            projects={projects}
                                        />
                                    )}
                                </ProductCard>
                            </li>
                        ))}
                    </ul>
                )}

                {pagination.last > 1 && (
                    <nav
                        aria-label="Pages"
                        className="flex items-center justify-between border-t border-hairline pt-6 text-sm"
                    >
                        {pagination.previous ? (
                            <Link href={pagination.previous} preserveScroll>
                                ← Previous
                            </Link>
                        ) : (
                            <span />
                        )}
                        <span className="text-umber tabular-nums">
                            Page {pagination.current} of {pagination.last}
                        </span>
                        {pagination.next ? (
                            <Link href={pagination.next} preserveScroll>
                                Next →
                            </Link>
                        ) : (
                            <span />
                        )}
                    </nav>
                )}
            </div>
        </>
    );
}
