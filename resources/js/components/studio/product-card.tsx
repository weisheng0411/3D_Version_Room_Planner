import { Eye, ImageIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import {
    ConditionBadge,
    SampleBadge,
} from '@/components/studio/product-badges';
import ModelViewer from '@/components/three/model-viewer';
import ModelThumbnail from '@/components/three/model-thumbnail';
import { formatMoney, formatSize } from '@/lib/money';
import type { Product } from '@/types';

type Props = {
    product: Product;
    onPreview: () => void;
    inlinePreview?: boolean;
    showingModel?: boolean;
    children?: ReactNode;
};

export default function ProductCard({
    product,
    onPreview,
    inlinePreview = false,
    showingModel = false,
    children,
}: Props) {
    const size = {
        length: product.length_m,
        width: product.width_m,
        height: product.height_m,
    };

    const closePreview = product.photo_url
        ? 'Back to photo'
        : 'Close 3D preview';

    return (
        <article className="group flex h-full flex-col gap-4">
            {inlinePreview ? (
                <div className="relative aspect-[4/3.6] overflow-hidden rounded-[6px] bg-paper">
                    {showingModel && product.model_url ? (
                        <ModelViewer
                            url={product.model_url}
                            size={size}
                            className="size-full"
                        />
                    ) : product.photo_url ? (
                        <img
                            src={product.photo_url}
                            alt={
                                product.is_sample
                                    ? `${product.name} reference photo`
                                    : product.name
                            }
                            loading="lazy"
                            decoding="async"
                            className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none"
                        />
                    ) : product.model_url ? (
                        <button
                            type="button"
                            onClick={onPreview}
                            tabIndex={-1}
                            aria-hidden="true"
                            className="size-full"
                        >
                            <ModelThumbnail
                                url={product.model_url}
                                imageUrl={product.thumbnail_url}
                                size={size}
                                alt=""
                                className="size-full transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none"
                            />
                        </button>
                    ) : (
                        <div className="grid size-full place-content-center justify-items-center gap-2 text-sm text-umber">
                            <ImageIcon className="size-6" aria-hidden="true" />
                            No product photo
                        </div>
                    )}
                    <span className="pointer-events-none absolute top-3 left-3 flex flex-wrap gap-1.5">
                        <ConditionBadge
                            product={product}
                            className="bg-paper/90 backdrop-blur"
                        />
                        {product.is_sample && <SampleBadge />}
                    </span>
                    {product.model_url && (
                        <button
                            type="button"
                            onClick={onPreview}
                            aria-label={
                                showingModel
                                    ? `${closePreview} of ${product.name}`
                                    : `Preview ${product.name} in 3D`
                            }
                            aria-pressed={showingModel}
                            className="absolute right-3 bottom-3 inline-flex min-h-11 items-center gap-1.5 rounded-[4px] bg-espresso/90 px-3 text-xs text-paper hover:bg-espresso focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                        >
                            {showingModel ? (
                                <ImageIcon
                                    className="size-3.5"
                                    aria-hidden="true"
                                />
                            ) : (
                                <Eye className="size-3.5" aria-hidden="true" />
                            )}
                            {showingModel ? closePreview : '3D preview'}
                        </button>
                    )}
                </div>
            ) : (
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
            )}
            <div className="grid gap-1.5">
                <div className="flex items-baseline justify-between gap-4">
                    <h2
                        className="line-clamp-1 font-serif text-2xl leading-tight"
                        title={product.name}
                    >
                        {product.name}
                    </h2>
                    <span className="shrink-0 font-medium tabular-nums">
                        {formatMoney(product.price)}
                    </span>
                </div>
                <p className="truncate text-sm text-umber">
                    {[product.brand, product.category_label]
                        .filter(Boolean)
                        .join(' · ')}
                </p>
                <p
                    className="line-clamp-2 min-h-[2lh] text-sm text-espresso/80"
                    title={product.description ?? undefined}
                >
                    {product.description}
                </p>
                {inlinePreview &&
                    product.is_second_hand &&
                    product.defect_notes && (
                        <p
                            className="line-clamp-1 text-sm text-umber"
                            title={product.defect_notes}
                        >
                            <span className="font-medium">
                                Wear and defects:
                            </span>{' '}
                            {product.defect_notes}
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
            {children && <div className="mt-auto">{children}</div>}
        </article>
    );
}
