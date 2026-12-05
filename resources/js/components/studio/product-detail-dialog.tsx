import type { ReactNode } from 'react';
import { useState } from 'react';
import { display } from '@/components/site/site-text';
import {
    ConditionBadge,
    SampleBadge,
} from '@/components/studio/product-badges';
import FitNotice from '@/components/three/fit-notice';
import ModelViewer from '@/components/three/model-viewer';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogTitle,
} from '@/components/ui/dialog';
import type { FitResult } from '@/lib/three/fit-model';
import { formatMoney } from '@/lib/money';
import { cn } from '@/lib/utils';
import type { Product } from '@/types';

type Props = {
    product: Product | null;
    onClose: () => void;
    /** Buttons under the details, such as "Add to Room". */
    actions?: ReactNode;
};

const metres = (value: number) => `${value.toFixed(2)} m`;

/** A closer look: the real model to turn around, and every detail. */
export default function ProductDetailDialog({
    product,
    onClose,
    actions,
}: Props) {
    const [fit, setFit] = useState<FitResult | null>(null);

    return (
        <Dialog
            open={product !== null}
            onOpenChange={(open) => !open && onClose()}
        >
            <DialogContent className="max-h-[92svh] gap-0 overflow-y-auto rounded-[8px] border-hairline bg-canvas p-0 text-espresso sm:max-w-5xl">
                {product && (
                    <div className="grid lg:grid-cols-[1.3fr_1fr]">
                        <div className="bg-paper p-4 lg:p-6">
                            <ModelViewer
                                url={product.model_url}
                                size={{
                                    length: product.length_m,
                                    width: product.width_m,
                                    height: product.height_m,
                                }}
                                onFit={setFit}
                                className="aspect-square w-full lg:aspect-[4/3.4]"
                            />
                        </div>
                        <div className="grid content-start gap-5 p-6 lg:p-8">
                            <div className="flex flex-wrap gap-1.5">
                                <ConditionBadge product={product} />
                                {product.is_sample && <SampleBadge />}
                            </div>
                            <div className="grid gap-1">
                                <DialogTitle
                                    className={cn(
                                        display,
                                        'text-4xl leading-tight',
                                    )}
                                >
                                    {product.name}
                                </DialogTitle>
                                <p className="text-umber">
                                    {[product.brand, product.category_label]
                                        .filter(Boolean)
                                        .join(' · ')}
                                </p>
                            </div>
                            <p className="font-serif text-3xl tabular-nums">
                                {formatMoney(product.price)}
                            </p>
                            <DialogDescription className="text-sm leading-relaxed text-espresso/85">
                                {product.description || 'No description.'}
                            </DialogDescription>
                            {product.is_second_hand && product.defect_notes && (
                                <p className="rounded-[6px] bg-brand/[0.07] px-4 py-3 text-sm text-brand-strong">
                                    <span className="font-medium">
                                        Wear and defects:{' '}
                                    </span>
                                    {product.defect_notes}
                                </p>
                            )}
                            <dl className="grid grid-cols-3 gap-3 border-y border-hairline py-4 text-sm">
                                {(
                                    [
                                        ['Length (m)', product.length_m],
                                        ['Width (m)', product.width_m],
                                        ['Height (m)', product.height_m],
                                    ] as const
                                ).map(([label, value]) => (
                                    <div key={label}>
                                        <dt className="text-umber">{label}</dt>
                                        <dd className="font-medium tabular-nums">
                                            {metres(value)}
                                        </dd>
                                    </div>
                                ))}
                            </dl>
                            {fit && fit.strategy === 'flat' && (
                                <FitNotice fit={fit} />
                            )}
                            {product.provider_name && (
                                <p className="text-xs text-umber">
                                    Sold by {product.provider_name}
                                    {product.is_sample &&
                                        ' · a demonstration piece, not a real listing'}
                                </p>
                            )}
                            {actions}
                        </div>
                    </div>
                )}
            </DialogContent>
        </Dialog>
    );
}
