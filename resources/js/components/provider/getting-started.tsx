import { ArrowRight, X } from 'lucide-react';
import StepBadge from '@/components/provider/step-badge';
import { SiteLink } from '@/components/site/site-button';
import { display } from '@/components/site/site-text';
import { useGuideVisibility } from '@/hooks/use-guide-visibility';
import { cn } from '@/lib/utils';
import type { GuideStep } from '@/types/guide';

type Props = {
    steps: GuideStep[];
    /** The heading while steps remain. */
    heading?: string;
    /** The line shown once every step is done. */
    doneText?: string;
    /** Where hiding the guide is remembered; each guide has its own. */
    storageKey?: string;
    testId?: string;
};

/**
 * A first-steps checklist: a progress bar, each step ticked off from what
 * the person has actually done, and one clear button for the next. Used by
 * providers for their first listing and by customers for their first room.
 */
export default function GettingStarted({
    steps,
    heading = 'Your first listing in four steps',
    doneText = 'Your pieces are live and in customers’ rooms.',
    storageKey,
    testId = 'provider-guide',
}: Props) {
    const { isHidden, setHidden } = useGuideVisibility(storageKey);

    const doneCount = steps.filter((step) => step.done).length;
    const next = steps.find((step) => !step.done) ?? null;
    const percentage = Math.round((doneCount / steps.length) * 100);

    if (isHidden) {
        return (
            <button
                type="button"
                onClick={() => setHidden(false)}
                className="w-fit text-sm text-umber underline decoration-espresso/20 underline-offset-4 hover:text-espresso"
            >
                Show the getting-started guide ({doneCount} of {steps.length}{' '}
                done)
            </button>
        );
    }

    return (
        <section
            aria-labelledby="guide-heading"
            className="grid gap-6 rounded-[6px] border border-hairline bg-paper p-6 sm:p-8"
            data-test={testId}
        >
            <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="grid gap-2">
                    <p className="font-mono text-[11px] tracking-[0.16em] text-umber uppercase">
                        Getting started
                    </p>
                    <h2
                        id="guide-heading"
                        className={cn(display, 'text-3xl sm:text-4xl')}
                    >
                        {next ? heading : 'You’re all set'}
                    </h2>
                    <p className="text-sm text-umber">
                        {next ? `Next: ${next.title.toLowerCase()}.` : doneText}
                    </p>
                </div>
                <div className="flex items-center gap-3">
                    <span className="font-mono text-xs text-umber tabular-nums">
                        {doneCount} of {steps.length} done
                    </span>
                    <button
                        type="button"
                        onClick={() => setHidden(true)}
                        className="grid size-9 place-items-center rounded-[6px] text-umber hover:bg-espresso/[0.06] hover:text-espresso"
                        aria-label="Hide the getting-started guide"
                    >
                        <X className="size-4" aria-hidden="true" />
                    </button>
                </div>
            </div>

            <div
                role="progressbar"
                aria-label="Getting-started progress"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={percentage}
                className="grid gap-1.5"
                style={{
                    gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))`,
                }}
            >
                {steps.map((step) => (
                    <span
                        key={step.key}
                        className={cn(
                            'h-1.5 rounded-full transition-colors duration-500',
                            step.done
                                ? 'bg-brand'
                                : step === next
                                  ? 'bg-brand/30'
                                  : 'bg-sand',
                        )}
                    />
                ))}
            </div>

            <ol className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                {steps.map((step, index) => {
                    const isNext = step === next;

                    return (
                        <li
                            key={step.key}
                            aria-current={isNext ? 'step' : undefined}
                            className={cn(
                                'grid content-start gap-3 rounded-[6px] p-4 ring-1 transition-colors ring-inset',
                                isNext
                                    ? 'bg-canvas ring-brand/40'
                                    : 'ring-hairline',
                            )}
                        >
                            <div className="flex items-center gap-3">
                                <StepBadge
                                    number={index + 1}
                                    state={
                                        step.done
                                            ? 'done'
                                            : isNext
                                              ? 'next'
                                              : 'todo'
                                    }
                                />
                                <h3
                                    className={cn(
                                        'text-sm font-medium',
                                        step.done
                                            ? 'text-umber line-through decoration-umber/40'
                                            : 'text-espresso',
                                    )}
                                >
                                    {step.title}
                                    <span className="sr-only">
                                        {step.done
                                            ? ' (done)'
                                            : isNext
                                              ? ' (next step)'
                                              : ''}
                                    </span>
                                </h3>
                            </div>
                            <p className="text-sm leading-relaxed text-umber">
                                {step.text}
                            </p>
                            {isNext && (
                                <SiteLink
                                    href={step.href}
                                    className="mt-1 w-fit"
                                    data-test={`guide-${step.key}`}
                                >
                                    {step.action}
                                    <ArrowRight
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                </SiteLink>
                            )}
                        </li>
                    );
                })}
            </ol>
        </section>
    );
}
