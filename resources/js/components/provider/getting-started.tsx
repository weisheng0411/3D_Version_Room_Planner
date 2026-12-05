import { ArrowRight, Check, X } from 'lucide-react';
import StepBadge from '@/components/provider/step-badge';
import { SiteLink } from '@/components/site/site-button';
import { display } from '@/components/site/site-text';
import { useGuideVisibility } from '@/hooks/use-guide-visibility';
import type { GuideName } from '@/hooks/use-guide-visibility';
import { cn } from '@/lib/utils';
import type { GuideStep } from '@/types/guide';

type Props = {
    steps: GuideStep[];
    guide?: GuideName;
    heading?: string;
    /** Shown in place of the heading once every step is done. */
    doneHeading?: string;
    doneText?: string;
};

/**
 * A getting-started checklist: a progress bar, each step ticked off from
 * what the person has actually done, and one clear button for the next.
 */
export default function GettingStarted({
    steps,
    guide = 'provider',
    heading = 'Your first listing in four steps',
    doneHeading = 'You’re all set',
    doneText = 'Your pieces are live and in customers’ rooms.',
}: Props) {
    const { isHidden, setHidden } = useGuideVisibility(guide);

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

    if (!next) {
        return (
            <section
                aria-label="Getting started"
                className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[6px] border border-hairline bg-paper px-5 py-4"
                data-test={`${guide}-guide`}
            >
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand text-paper">
                    <Check className="size-4" aria-hidden="true" />
                </span>
                <p className="min-w-0 flex-1 text-sm text-umber">
                    <span className="font-medium text-espresso">
                        {doneHeading}.
                    </span>{' '}
                    {doneText}
                </p>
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
            </section>
        );
    }

    return (
        <section
            aria-labelledby="guide-heading"
            className="grid gap-6 rounded-[6px] border border-hairline bg-paper p-6 sm:p-8"
            data-test={`${guide}-guide`}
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
                        {next ? heading : doneHeading}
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
