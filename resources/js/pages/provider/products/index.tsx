import { Head, Link } from '@inertiajs/react';
import { Box, Plus } from 'lucide-react';
import StatusBadge from '@/components/provider/status-badge';
import {
    ConditionBadge,
    SampleBadge,
} from '@/components/studio/product-badges';
import ModelThumbnail from '@/components/three/model-thumbnail';
import { SiteLink } from '@/components/site/site-button';
import { Eyebrow, display } from '@/components/site/site-text';
import { formatMoney, formatSize } from '@/lib/money';
import { cn } from '@/lib/utils';
import { create, edit } from '@/routes/provider/products';
import type { Product } from '@/types';

export default function ProductIndex({ products }: { products: Product[] }) {
    const publishedCount = products.filter(
        (product) => product.status === 'published',
    ).length;

    return (
        <>
            <Head title="My products" />
            <div className="grid gap-10">
                <header className="flex flex-wrap items-end justify-between gap-6 border-b border-hairline pb-8">
                    <div className="grid gap-4">
                        <Eyebrow className="text-umber">Seller studio</Eyebrow>
                        <h1 className={cn(display, 'text-5xl lg:text-6xl')}>
                            My products
                        </h1>
                        <p className="text-umber tabular-nums">
                            {products.length} listed · {publishedCount}{' '}
                            published
                        </p>
                    </div>
                    <SiteLink href={create()} scale="lg">
                        <Plus className="size-4" aria-hidden="true" />
                        Add a product
                    </SiteLink>
                </header>

                {products.length === 0 ? (
                    <div className="grid justify-items-center gap-4 rounded-[6px] border border-dashed border-espresso/25 px-6 py-20 text-center">
                        <Box className="size-8 text-umber" aria-hidden="true" />
                        <p className={cn(display, 'text-3xl')}>
                            Nothing listed yet
                        </p>
                        <p className="max-w-sm text-umber">
                            Add your first piece with its 3D model. Customers
                            see it once you publish.
                        </p>
                    </div>
                ) : (
                    <ul className="grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
                        {products.map((product) => (
                            <li key={product.id}>
                                <Link
                                    href={edit(product.id)}
                                    className="group grid gap-4"
                                >
                                    <div className="relative overflow-hidden rounded-[6px]">
                                        <ModelThumbnail
                                            url={product.model_url}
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
                                            {product.is_sample && (
                                                <SampleBadge />
                                            )}
                                        </span>
                                    </div>
                                    <div className="grid gap-1.5">
                                        <div className="flex items-baseline justify-between gap-4">
                                            <h2 className="font-serif text-2xl leading-tight group-hover:underline group-hover:decoration-hairline group-hover:underline-offset-4">
                                                {product.name}
                                            </h2>
                                            <span className="shrink-0 font-medium tabular-nums">
                                                {formatMoney(product.price)}
                                            </span>
                                        </div>
                                        <p className="flex flex-wrap items-center gap-2 text-sm text-umber">
                                            <ConditionBadge product={product} />
                                            {[
                                                product.brand,
                                                product.category_label,
                                            ]
                                                .filter(Boolean)
                                                .join(' · ')}
                                        </p>
                                        <p className="text-xs text-umber/80 tabular-nums">
                                            {formatSize(
                                                product.length_m,
                                                product.width_m,
                                                product.height_m,
                                            )}
                                            {(product.placements_count ?? 0) >
                                                0 &&
                                                ` · in ${product.placements_count} room${product.placements_count === 1 ? '' : 's'}`}
                                        </p>
                                    </div>
                                </Link>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </>
    );
}
