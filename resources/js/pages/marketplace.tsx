import { Head, Link, router, usePage } from '@inertiajs/react';
import { Plus, Search, Store } from 'lucide-react';
import type { FormEvent } from 'react';
import { useState } from 'react';
import { SiteButton, SiteLink } from '@/components/site/site-button';
import { SelectField } from '@/components/site/site-field';
import EmptyState from '@/components/studio/empty-state';
import PageHeader from '@/components/studio/page-header';
import ProductCard from '@/components/studio/product-card';
import ProductDetailDialog from '@/components/studio/product-detail-dialog';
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
    const [previewing, setPreviewing] = useState<Product | null>(null);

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

                <div className="grid gap-4 lg:grid-cols-[2fr_1fr_1fr] lg:items-end">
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
                                    placeholder="Sofa, oak, RoomFit…"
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
                        id="category"
                        label="Category"
                        value={filters.category ?? ''}
                        onChange={(event) =>
                            filter({ category: event.target.value || null })
                        }
                        options={[
                            { value: '', label: 'All categories' },
                            ...categories,
                        ]}
                    />
                    <SelectField
                        id="condition"
                        label="Condition"
                        value={filters.condition ?? ''}
                        onChange={(event) =>
                            filter({ condition: event.target.value || null })
                        }
                        options={[
                            { value: '', label: 'New and second-hand' },
                            ...conditions,
                        ]}
                    />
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
                                    onPreview={() => setPreviewing(product)}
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

            <ProductDetailDialog
                product={previewing}
                onClose={() => setPreviewing(null)}
                actions={
                    previewing &&
                    isCustomer && (
                        <AddToProject
                            product={previewing}
                            projects={projects}
                        />
                    )
                }
            />
        </>
    );
}
