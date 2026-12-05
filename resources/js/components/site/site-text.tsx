import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** Small numbered kicker above a section heading: "03 — Marketplace". */
export function Eyebrow({
    index,
    children,
    className,
}: {
    index?: string;
    children: ReactNode;
    className?: string;
}) {
    return (
        <p
            className={cn(
                'flex items-center gap-3 font-mono text-[11px] tracking-[0.16em] uppercase',
                className,
            )}
        >
            {index && <span>{index}</span>}
            {index && (
                <span
                    aria-hidden="true"
                    className="h-px w-8 bg-current opacity-40"
                />
            )}
            <span>{children}</span>
        </p>
    );
}

/** The editorial serif used for every display heading. */
export const display = 'font-serif font-normal tracking-[-0.02em] text-balance';

/** A label that says a figure is made up for illustration. */
export function SampleTag({ className }: { className?: string }) {
    return (
        <span
            className={cn(
                'inline-flex w-fit items-center justify-self-start rounded-[4px] border border-current/25 px-1.5 py-0.5 font-mono text-[10px] tracking-[0.14em] uppercase',
                className,
            )}
        >
            Sample
        </span>
    );
}
