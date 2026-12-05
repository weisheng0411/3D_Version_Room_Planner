import { Head, Link } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';
import ProductForm from '@/components/provider/product-form';
import { Eyebrow, display } from '@/components/site/site-text';
import { cn } from '@/lib/utils';
import { index } from '@/routes/provider/products';
import type { Option } from '@/types';

type Props = {
    categories: Option[];
    conditions: Option[];
    hi3dUrl: string;
};

export default function CreateProduct({
    categories,
    conditions,
    hi3dUrl,
}: Props) {
    return (
        <>
            <Head title="Add a product" />
            <div className="grid gap-10">
                <header className="grid gap-4 border-b border-hairline pb-8">
                    <Link
                        href={index()}
                        className="inline-flex w-fit items-center gap-2 text-sm text-umber hover:text-espresso"
                    >
                        <ArrowLeft className="size-4" aria-hidden="true" />
                        My products
                    </Link>
                    <Eyebrow className="text-umber">New listing</Eyebrow>
                    <h1 className={cn(display, 'text-5xl lg:text-6xl')}>
                        Add a product
                    </h1>
                    <p className="max-w-xl text-umber">
                        Fill in the details and upload the piece’s 3D model. You
                        can turn it around and check its size before you
                        publish.
                    </p>
                </header>
                <ProductForm
                    categories={categories}
                    conditions={conditions}
                    hi3dUrl={hi3dUrl}
                />
            </div>
        </>
    );
}
