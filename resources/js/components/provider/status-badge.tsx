import { cn } from '@/lib/utils';
import type { Product } from '@/types';

export default function StatusBadge({
    status,
    className,
}: {
    status: Product['status'];
    className?: string;
}) {
    return (
        <span
            className={cn(
                'inline-flex w-fit items-center gap-1.5 rounded-[4px] px-2 py-1 font-mono text-[10px] tracking-[0.14em] uppercase',
                status === 'published'
                    ? 'bg-brand/10 text-brand-strong'
                    : 'bg-espresso/[0.07] text-umber',
                className,
            )}
        >
            <span
                aria-hidden="true"
                className={cn(
                    'size-1.5 rounded-full',
                    status === 'published' ? 'bg-brand' : 'bg-umber/50',
                )}
            />
            {status === 'published' ? 'Published' : 'Draft'}
        </span>
    );
}
