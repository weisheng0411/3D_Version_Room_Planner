import { Eye } from 'lucide-react';
import type { ReactNode } from 'react';
import {
    ConditionBadge,
    SampleBadge,
} from '@/components/studio/product-badges';
import ModelThumbnail from '@/components/three/model-thumbnail';
import { formatMoney, formatSize } from '@/lib/money';
import type { Product } from '@/types';

type Props = {
    product: Product;
    onPreview: () => void;
    children?: ReactNode;
};

/** A marketplace listing: a still of the real model and the key facts. */
export default function ProductCard({ product, onPreview, children }: Props) {
    return (
        <article className="group grid content-start gap-4">
            <button
                type="button"
                onClick={onPreview}
                className="relative overflow-hidden rounded-[6px] text-left focus-visible:ring-2 focus-visible:ring-brand/50 focus-visible:outline-none"
                aria-label={`Preview ${product.name} in 3D`}
            >
                <ModelThumbnail
                    url={product.model_url}
                    imageUrl={product.thumbnail_url}
                    size={{
                        length: product.length_m,
                        width: product.width_m,
                        height: product.height_m,
                    }}
                    alt=""
                    className="aspect-[4/3.6] transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03] motion-reduce:transition-none"
                />
                <span className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                    <ConditionBadge
                        product={product}
                        className="bg-paper/90 backdrop-blur"
                    />
                    {product.is_sample && <SampleBadge />}
                </span>
                <span className="absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-[4px] bg-espresso/85 px-2 py-1 text-xs text-paper opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
                    <Eye className="size-3.5" aria-hidden="true" />
                    3D preview
                </span>
            </button>
            <div className="grid gap-1.5">
                <div className="flex items-baseline justify-between gap-4">
                    <h2 className="font-serif text-2xl leading-tight">
                        {product.name}
                    </h2>
                    <span className="shrink-0 font-medium tabular-nums">
                        {formatMoney(product.price)}
                    </span>
                </div>
                <p className="text-sm text-umber">
                    {[product.brand, product.category_label]
                        .filter(Boolean)
                        .join(' · ')}
                </p>
                {product.description && (
                    <p className="line-clamp-2 text-sm text-espresso/80">
                        {product.description}
                    </p>
                )}
                <p className="text-xs text-umber/80 tabular-nums">
                    {formatSize(
                        product.length_m,
                        product.width_m,
                        product.height_m,
                    )}
                </p>
            </div>
            {children}
        </article>
    );
}
