import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

export type StepState = 'done' | 'next' | 'todo';

/** The numbered circle every guide step uses: ticked, next, or still to do. */
export default function StepBadge({
    number,
    state,
    className,
}: {
    number: number;
    state: StepState;
    className?: string;
}) {
    return (
        <span
            className={cn(
                'grid size-8 shrink-0 place-items-center rounded-full font-mono text-xs tabular-nums transition-colors',
                state === 'done' && 'bg-brand text-paper',
                state === 'next' &&
                    'bg-paper font-medium text-brand-strong shadow-[0_0_0_4px_rgb(180_83_42/0.14)] ring-2 ring-brand',
                state === 'todo' && 'bg-sand text-umber',
                className,
            )}
        >
            {state === 'done' ? (
                <Check className="size-4" aria-hidden="true" />
            ) : (
                number
            )}
            <span className="sr-only">
                {state === 'done'
                    ? ', done'
                    : state === 'next'
                      ? ', next step'
                      : ''}
            </span>
        </span>
    );
}
