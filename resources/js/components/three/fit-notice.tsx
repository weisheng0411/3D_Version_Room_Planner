import { Info, Ruler } from 'lucide-react';
import type { FitResult } from '@/lib/three/fit-model';
import { cn } from '@/lib/utils';

const metres = (value: number) => `${value.toFixed(2)} m`;
const triple = (size: { length: number; width: number; height: number }) =>
    `${metres(size.length)} × ${metres(size.width)} × ${metres(size.height)}`;

/**
 * Says how an uploaded model was scaled to the stated size: matched
 * exactly, or scaled evenly because its proportions are different.
 */
export default function FitNotice({
    fit,
    className,
}: {
    fit: FitResult;
    className?: string;
}) {
    const isExact = fit.strategy === 'exact';

    return (
        <div
            className={cn(
                'grid gap-2 rounded-[6px] px-4 py-3 text-sm',
                isExact
                    ? 'bg-paper ring-1 ring-hairline'
                    : 'bg-brand/[0.07] text-brand-strong ring-1 ring-brand/20',
                className,
            )}
        >
            <p className="flex items-start gap-2 font-medium">
                {isExact ? (
                    <Ruler
                        className="mt-0.5 size-4 shrink-0"
                        aria-hidden="true"
                    />
                ) : (
                    <Info
                        className="mt-0.5 size-4 shrink-0"
                        aria-hidden="true"
                    />
                )}
                {isExact
                    ? 'The model matches the stated size.'
                    : `The model’s proportions differ from the stated size by ${Math.round(fit.mismatch * 100)}%. It is scaled evenly to fit inside the stated size, so its shape is kept.`}
            </p>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 font-mono text-xs text-umber tabular-nums">
                <dt>As modelled</dt>
                <dd>{triple(fit.original)}</dd>
                <dt>In rooms</dt>
                <dd>{triple(fit.fitted)}</dd>
            </dl>
            {fit.turned && (
                <p className="text-xs text-umber">
                    Turned 90° so its long side runs along the length.
                </p>
            )}
        </div>
    );
}
