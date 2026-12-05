import { Info, Ruler } from 'lucide-react';
import type { FitResult } from '@/lib/three/fit-model';
import { cn } from '@/lib/utils';

const metres = (value: number) => `${value.toFixed(2)} m`;
const triple = (size: { length: number; width: number; height: number }) =>
    `${metres(size.length)} × ${metres(size.width)} × ${metres(size.height)}`;

/**
 * Shows the physical size of the scaled model and flags missing thickness.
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
                    ? 'The model is scaled to your entered dimensions.'
                    : 'This model is flat on at least one axis. Upload a model with thickness on that axis to match all three dimensions.'}
            </p>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 font-mono text-xs text-umber tabular-nums">
                <dt>Model size</dt>
                <dd>{triple(fit.fitted)}</dd>
            </dl>
            {fit.turned && (
                <p className="text-xs text-umber">
                    Turned 90° to align with the entered footprint.
                </p>
            )}
        </div>
    );
}
