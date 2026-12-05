import { Head, Link } from '@inertiajs/react';
import { Box, Pencil, Plus, Trash2 } from 'lucide-react';
import { deleteProduct } from '@/components/provider/delete-product';
import StatusBadge from '@/components/provider/status-badge';
import { SiteLink } from '@/components/site/site-button';
import { display } from '@/components/site/site-text';
import EmptyState from '@/components/studio/empty-state';
import PageHeader from '@/components/studio/page-header';
import {
    ConditionBadge,
    SampleBadge,
} from '@/components/studio/product-badges';
import ModelThumbnail from '@/components/three/model-thumbnail';
import { formatMoney } from '@/lib/money';
import { cn } from '@/lib/utils';
import { create, edit } from '@/routes/provider/products';
import type { Product } from '@/types';

type Props = {
    stats: { total: number; published: number; draft: number };
    products: Product[];
};

export default function ProviderDashboard({ stats, products }: Props) {
    const tiles = [
        { label: 'Products', value: stats.total },
        { label: 'Published', value: stats.published },
        { label: 'Draft', value: stats.draft },
    ];

    return (
        <>
            <Head title="Dashboard" />
            <div className="grid gap-12">
                <PageHeader
                    eyebrow="Seller studio"
                    title="Dashboard"
                    description="Your catalogue at a glance. Only published pieces can be placed in customers’ rooms."
                    action={
                        <SiteLink
                            href={create()}
                            scale="lg"
                            data-test="add-product-button"
                        >
                            <Plus className="size-5" aria-hidden="true" />
                            Add New Product
                        </SiteLink>
                    }
                />

                <dl className="grid grid-cols-3 divide-x divide-hairline rounded-[6px] border border-hairline bg-paper">
                    {tiles.map((tile) => (
                        <div
                            key={tile.label}
                            className="grid gap-1 px-5 py-6 sm:px-8"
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
                        </div>
                    ))}
                </dl>

                <section
                    aria-labelledby="products-heading"
                    className="grid gap-6"
                >
                    <h2
                        id="products-heading"
                        className={cn(
                            display,
                            'border-b border-hairline pb-5 text-4xl',
                        )}
                    >
                        Products
                    </h2>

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
                    ) : (
                        <div className="overflow-x-auto rounded-[6px] border border-hairline bg-paper">
                            <table className="w-full min-w-[44rem] text-left text-sm">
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
                                            Condition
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
                                            <span className="sr-only">
                                                Actions
                                            </span>
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-hairline">
                                    {products.map((product) => (
                                        <tr
                                            key={product.id}
                                            className="transition-colors hover:bg-canvas/60"
                                        >
                                            <td className="px-5 py-3">
                                                <div className="flex items-center gap-3">
                                                    <ModelThumbnail
                                                        url={product.model_url}
                                                        size={{
                                                            length: product.length_m,
                                                            width: product.width_m,
                                                            height: product.height_m,
                                                        }}
                                                        alt=""
                                                        className="size-12 shrink-0 rounded-[4px] [&_span]:hidden"
                                                    />
                                                    <span className="grid">
                                                        <Link
                                                            href={edit(
                                                                product.id,
                                                            )}
                                                            className="font-medium hover:underline hover:underline-offset-4"
                                                        >
                                                            {product.name}
                                                        </Link>
                                                        <span className="flex items-center gap-1.5 text-xs text-umber">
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
                                                <ConditionBadge
                                                    product={product}
                                                />
                                            </td>
                                            <td className="px-5 py-3">
                                                <StatusBadge
                                                    status={product.status}
                                                />
                                            </td>
                                            <td className="px-5 py-3">
                                                <div className="flex justify-end gap-1">
                                                    <Link
                                                        href={edit(product.id)}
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
                                                        className="inline-flex h-9 items-center gap-1.5 rounded-[6px] px-3 text-warning hover:bg-warning/10 disabled:cursor-not-allowed disabled:text-umber/40 disabled:hover:bg-transparent"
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
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>
            </div>
        </>
    );
}
