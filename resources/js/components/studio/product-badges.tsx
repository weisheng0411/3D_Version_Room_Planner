import { FlaskConical } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Product } from '@/types';

const badge =
    'inline-flex w-fit items-center gap-1 rounded-[4px] px-1.5 py-0.5 font-mono text-[10px] tracking-[0.12em] uppercase';

/** New or second-hand, in words and colour. */
export function ConditionBadge({
    product,
    className,
}: {
    product: Pick<Product, 'is_second_hand' | 'condition_label'>;
    className?: string;
}) {
    return (
        <span
            className={cn(
                badge,
                product.is_second_hand
                    ? 'bg-brand/10 text-brand-strong ring-1 ring-brand/25'
                    : 'bg-espresso/[0.06] text-espresso ring-1 ring-espresso/15',
                className,
            )}
        >
            {product.condition_label}
        </span>
    );
}

/** Marks demonstration furniture that is not really for sale. */
export function SampleBadge({ className }: { className?: string }) {
    return (
        <span
            title="Demonstration piece made for this prototype. Not a real listing."
            className={cn(
                badge,
                'bg-sky-50 text-sky-800 ring-1 ring-sky-700/20',
                className,
            )}
        >
            <FlaskConical className="size-3" aria-hidden="true" />
            Sample
        </span>
    );
}
