import { Head } from '@inertiajs/react';
import { Box, Clock, PencilLine, Ruler } from 'lucide-react';
import ListingBreadcrumb from '@/components/provider/listing-breadcrumb';
import ProductForm from '@/components/provider/product-form';
import { display } from '@/components/site/site-text';
import { cn } from '@/lib/utils';
import type { Option } from '@/types';

/** What to have ready before starting, in the order the form asks for it. */
const NEEDS = [
    {
        icon: PencilLine,
        title: 'Name, price and a short description',
        text: 'Materials and finish help customers decide.',
    },
    {
        icon: Box,
        title: 'Its 3D model, as .glb or .gltf',
        text: 'No model yet? You can make one with Hi3D.',
    },
    {
        icon: Ruler,
        title: 'Its real length, width and height',
        text: 'We can measure the model for you.',
    },
];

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
                <header className="grid gap-8 border-b border-hairline pb-8 lg:grid-cols-12 lg:items-end">
                    <div className="grid content-start gap-5 lg:col-span-7">
                        <ListingBreadcrumb current="New listing" />
                        <h1
                            className={cn(
                                display,
                                'animate-enter text-5xl leading-[0.95] motion-reduce:animate-none lg:text-6xl',
                            )}
                        >
                            Add a product
                        </h1>
                        <p className="max-w-xl text-umber">
                            Fill in the details and upload the piece’s 3D model.
                            You can turn it around and check its size before you
                            publish.
                        </p>
                    </div>
                    <aside
                        aria-labelledby="needs-heading"
                        className="grid gap-4 rounded-[6px] border border-hairline bg-paper p-5 lg:col-span-5"
                    >
                        <div className="flex items-baseline justify-between gap-3">
                            <h2
                                id="needs-heading"
                                className="font-mono text-[11px] tracking-[0.16em] text-umber uppercase"
                            >
                                What you’ll need
                            </h2>
                            <span className="inline-flex items-center gap-1.5 text-xs text-umber">
                                <Clock
                                    className="size-3.5"
                                    aria-hidden="true"
                                />
                                About 5 minutes
                            </span>
                        </div>
                        <ul className="grid gap-3 text-sm">
                            {NEEDS.map(({ icon: Icon, title, text }) => (
                                <li key={title} className="flex gap-3">
                                    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand/[0.08] text-brand">
                                        <Icon
                                            className="size-4"
                                            aria-hidden="true"
                                        />
                                    </span>
                                    <span className="grid gap-0.5">
                                        <span className="font-medium text-espresso">
                                            {title}
                                        </span>
                                        <span className="text-umber">
                                            {text}
                                        </span>
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </aside>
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
