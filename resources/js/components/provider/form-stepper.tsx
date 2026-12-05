import { ArrowDown, ArrowRight } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import StepBadge from '@/components/provider/step-badge';
import type { StepState } from '@/components/provider/step-badge';
import { cn } from '@/lib/utils';

export type FormStep = {
    key: string;
    label: string;
    hint: string;
    /** The id of the section this step jumps to. */
    target: string;
    done: boolean;
};

/** Which state each step is in: done, the first one not done, or later. */
export function stepStates(steps: FormStep[]): StepState[] {
    const nextIndex = steps.findIndex((step) => !step.done);

    return steps.map((step, index) =>
        step.done ? 'done' : index === nextIndex ? 'next' : 'todo',
    );
}

/** How long a section stays outlined after the provider jumps to it. */
const SPOTLIGHT_MS = 4000;

let spotlightTimer: number | undefined;

/**
 * Scroll to a step's section and outline it in terracotta, so the provider
 * sees at once where to work. The outline goes once the time is up.
 */
export function spotlight(target: string): HTMLElement | null {
    const anchor = document.getElementById(target);
    const section =
        anchor?.closest<HTMLElement>('[data-step-section]') ?? anchor;

    if (!section || !anchor) {
        return null;
    }

    document
        .querySelectorAll('[data-spotlight]')
        .forEach((element) => element.removeAttribute('data-spotlight'));
    anchor.scrollIntoView({
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
            ? 'auto'
            : 'smooth',
        block: anchor.matches('input, textarea, select') ? 'center' : 'start',
    });
    section.setAttribute('data-spotlight', '');
    window.clearTimeout(spotlightTimer);
    spotlightTimer = window.setTimeout(
        () => section.removeAttribute('data-spotlight'),
        SPOTLIGHT_MS,
    );

    return section;
}

/**
 * The product form's route map: five numbered steps in order, ticked off as
 * the provider fills the form, with the next one spelled out. Each step
 * jumps to its section.
 */
export default function FormStepper({ steps }: { steps: FormStep[] }) {
    const states = stepStates(steps);
    const next = steps[states.indexOf('next')] ?? null;
    const [chosen, setChosen] = useState<string | null>(null);
    const timer = useRef<number | undefined>(undefined);

    useEffect(() => () => window.clearTimeout(timer.current), []);

    function goTo(step: FormStep) {
        spotlight(step.target);
        setChosen(step.key);
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setChosen(null), SPOTLIGHT_MS);
    }

    return (
        <nav
            aria-label="Steps to list this product"
            className="grid gap-4 rounded-[6px] border border-hairline bg-paper p-5 sm:p-6"
            data-test="product-form-stepper"
        >
            <ol className="grid grid-cols-5 gap-2">
                {steps.map((step, index) => (
                    <li key={step.key} className="relative min-w-0">
                        {index > 0 && (
                            <span
                                aria-hidden="true"
                                className={cn(
                                    'absolute top-4 right-1/2 left-[-50%] -z-0 h-px',
                                    states[index - 1] === 'done'
                                        ? 'bg-brand'
                                        : 'bg-hairline',
                                )}
                            />
                        )}
                        <a
                            href={`#${step.target}`}
                            onClick={(event) => {
                                event.preventDefault();
                                goTo(step);
                            }}
                            aria-current={
                                states[index] === 'next' ? 'step' : undefined
                            }
                            className="group relative grid justify-items-center gap-2 rounded-[6px] pb-1 text-center focus-visible:ring-2 focus-visible:ring-brand/50 focus-visible:outline-none"
                        >
                            <StepBadge
                                number={index + 1}
                                state={states[index]}
                                className={cn(
                                    'transition-transform group-hover:scale-110 motion-reduce:transition-none',
                                    chosen === step.key &&
                                        'scale-110 ring-2 ring-brand ring-offset-2 ring-offset-paper',
                                )}
                            />
                            <span
                                className={cn(
                                    'text-xs leading-tight transition-colors sm:text-sm',
                                    chosen === step.key
                                        ? 'font-medium text-brand-strong'
                                        : states[index] === 'next'
                                          ? 'font-medium text-espresso'
                                          : 'text-umber group-hover:text-espresso',
                                )}
                            >
                                {step.label}
                            </span>
                            <span
                                aria-hidden="true"
                                className={cn(
                                    'h-0.5 w-8 rounded-full bg-brand transition-opacity',
                                    chosen === step.key
                                        ? 'opacity-100'
                                        : 'opacity-0',
                                )}
                            />
                        </a>
                    </li>
                ))}
            </ol>
            <div
                aria-live="polite"
                className={cn(
                    'flex flex-wrap items-center justify-center gap-x-4 gap-y-2 rounded-[6px] px-4 py-3 text-center text-sm',
                    next
                        ? 'bg-brand/[0.08] text-umber ring-1 ring-brand/25'
                        : 'bg-sand/60 text-umber',
                )}
            >
                {next ? (
                    <>
                        <span className="flex items-center gap-2">
                            <ArrowDown
                                className="size-4 shrink-0 text-brand"
                                aria-hidden="true"
                            />
                            <span>
                                <span className="font-medium text-espresso">
                                    Next: {next.label}.
                                </span>{' '}
                                {next.hint}
                            </span>
                        </span>
                        <button
                            type="button"
                            onClick={() => goTo(next)}
                            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[6px] bg-brand px-3 text-sm font-medium text-white transition-colors hover:bg-brand-strong focus-visible:ring-2 focus-visible:ring-brand/50 focus-visible:ring-offset-2 focus-visible:outline-none"
                            data-test="product-form-stepper-go"
                        >
                            Take me there
                            <ArrowRight className="size-4" aria-hidden="true" />
                        </button>
                    </>
                ) : (
                    'Every step is done. This piece is live for customers.'
                )}
            </div>
        </nav>
    );
}
