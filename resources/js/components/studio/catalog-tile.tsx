import { Plus } from 'lucide-react';
import ModelThumbnail from '@/components/three/model-thumbnail';
import { formatMoney } from '@/lib/money';
import type { Product } from '@/types';

type Props = {
    product: Product;
    onPreview: () => void;
    onAdd: () => void;
};

/**
 * A compact catalogue square for the room editor: the piece, its name and
 * price. The full details wait until the piece is opened or placed.
 */
export default function CatalogTile({ product, onPreview, onAdd }: Props) {
    return (
        <article className="group relative grid min-w-0 content-start gap-2">
            <button
                type="button"
                onClick={onPreview}
                className="grid min-w-0 gap-2 rounded-[6px] text-left focus-visible:ring-2 focus-visible:ring-brand/50 focus-visible:outline-none"
                aria-label={`View ${product.name}`}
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
                    className="aspect-square rounded-[6px] ring-1 ring-hairline transition-shadow ring-inset group-hover:ring-espresso/25"
                />
                <span className="grid min-w-0 gap-0.5 px-0.5">
                    <span className="text-[13px] leading-snug font-medium break-words text-espresso">
                        {product.name}
                    </span>
                    <span className="text-xs text-umber tabular-nums">
                        {formatMoney(product.price)}
                    </span>
                </span>
            </button>
            <button
                type="button"
                onClick={onAdd}
                disabled={!product.model_url}
                className="absolute top-1.5 right-1.5 grid size-8 place-items-center rounded-full bg-brand text-paper shadow-sm transition-colors hover:bg-brand-strong focus-visible:ring-2 focus-visible:ring-brand/50 focus-visible:ring-offset-2 focus-visible:outline-none disabled:opacity-40"
                aria-label={`Add ${product.name} to room`}
                data-test={`add-${product.id}`}
            >
                <Plus className="size-4" aria-hidden="true" />
            </button>
        </article>
    );
}
