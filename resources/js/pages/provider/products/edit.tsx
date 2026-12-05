import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, Trash2 } from 'lucide-react';
import { deleteProduct } from '@/components/provider/delete-product';
import ProductForm from '@/components/provider/product-form';
import PublishPanel from '@/components/provider/publish-panel';
import { Eyebrow, display } from '@/components/site/site-text';
import { formatMoney } from '@/lib/money';
import { cn } from '@/lib/utils';
import { index } from '@/routes/provider/products';
import type { Option, Product } from '@/types';

type Props = {
    categories: Option[];
    conditions: Option[];
    hi3dUrl: string;
    product: Product;
    publishBlockers: string[];
};

export default function EditProduct({
    categories,
    conditions,
    hi3dUrl,
    product,
    publishBlockers,
}: Props) {
    const placements = product.placements_count ?? 0;

    return (
        <>
            <Head title={product.name} />
            <div className="grid gap-10">
                <header className="grid gap-8 border-b border-hairline pb-8 lg:grid-cols-12">
                    <div className="grid content-start gap-4 lg:col-span-8">
                        <Link
                            href={index()}
                            className="inline-flex w-fit items-center gap-2 text-sm text-umber hover:text-espresso"
                        >
                            <ArrowLeft className="size-4" aria-hidden="true" />
                            My products
                        </Link>
                        <Eyebrow className="text-umber">
                            {product.category_label} · {product.condition_label}
                        </Eyebrow>
                        <h1 className={cn(display, 'text-5xl lg:text-6xl')}>
                            {product.name}
                        </h1>
                        <p className="font-serif text-2xl text-umber">
                            {formatMoney(product.price)}
                        </p>
                    </div>
                    <div className="lg:col-span-4">
                        <PublishPanel
                            product={product}
                            blockers={publishBlockers}
                        />
                    </div>
                </header>

                <ProductForm
                    key={product.updated_at}
                    categories={categories}
                    conditions={conditions}
                    hi3dUrl={hi3dUrl}
                    product={product}
                />

                <section className="flex flex-wrap items-center justify-between gap-4 rounded-[6px] border border-warning/25 px-6 py-5">
                    <div>
                        <h2 className="font-medium">Delete this product</h2>
                        <p className="text-sm text-umber">
                            {placements > 0
                                ? `Placed in ${placements} customer room${placements === 1 ? '' : 's'}. Deleting takes it out of them; moving it back to draft keeps them.`
                                : 'Removes the product and its 3D model for good.'}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => deleteProduct(product)}
                        className="inline-flex h-11 items-center gap-2 rounded-[6px] px-4 text-sm font-medium text-warning ring-1 ring-warning/30 ring-inset hover:bg-warning/10"
                    >
                        <Trash2 className="size-4" aria-hidden="true" />
                        Delete
                    </button>
                </section>
            </div>
        </>
    );
}
