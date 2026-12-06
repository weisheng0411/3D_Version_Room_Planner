import { Link } from '@inertiajs/react';
import { ArrowRight, MapPin, X } from 'lucide-react';
import { useGuideVisibility } from '@/hooks/use-guide-visibility';
import { cn } from '@/lib/utils';
import type { GuideStep } from '@/types/guide';

type Props = {
    steps: GuideStep[];
    /** The current page's path, to tell the person when they are already there. */
    path: string;
    /** What to say when the next step is on this page. */
    hereText?: string;
    /** Where hiding the guide is remembered; each guide has its own. */
    storageKey?: string;
    testId?: string;
};

/**
 * A slim reminder under the menu on every page: which getting-started step
 * comes next and one click to it. Gone once every step is done.
 */
export default function GuideStrip({
    steps,
    path,
    hereText = 'You’re on this step. Follow the numbered sections below.',
    storageKey,
    testId = 'provider-guide-strip',
}: Props) {
    const { isHidden, setHidden } = useGuideVisibility(storageKey);
    const nextIndex = steps.findIndex((step) => !step.done);

    if (isHidden || nextIndex === -1) {
        return null;
    }

    const next = steps[nextIndex];
    const isHere = new URL(next.href, 'http://x').pathname === path;

    return (
        <div className="border-b border-hairline bg-paper" data-test={testId}>
            <div className="mx-auto flex max-w-[90rem] flex-wrap items-center gap-x-6 gap-y-2 px-5 py-3 sm:px-10">
                <div className="flex min-w-0 items-center gap-3">
                    <span className="shrink-0 font-mono text-[11px] tracking-[0.16em] text-umber uppercase">
                        Step {nextIndex + 1} of {steps.length}
                    </span>
                    <span
                        aria-hidden="true"
                        className="grid w-24 shrink-0 gap-1"
                        style={{
                            gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))`,
                        }}
                    >
                        {steps.map((step, index) => (
                            <span
                                key={step.key}
                                className={cn(
                                    'h-1 rounded-full',
                                    step.done
                                        ? 'bg-brand'
                                        : index === nextIndex
                                          ? 'bg-brand/30'
                                          : 'bg-sand',
                                )}
                            />
                        ))}
                    </span>
                    <span className="truncate text-sm font-medium text-espresso">
                        {next.title}
                    </span>
                </div>

                <div className="ml-auto flex items-center gap-2">
                    {isHere ? (
                        <span className="inline-flex items-center gap-1.5 text-sm text-brand-strong">
                            <MapPin
                                className="size-4 shrink-0"
                                aria-hidden="true"
                            />
                            {hereText}
                        </span>
                    ) : (
                        <Link
                            href={next.href}
                            className="inline-flex h-9 items-center gap-1.5 rounded-[6px] bg-brand px-4 text-sm font-medium text-white transition-colors hover:bg-brand-strong"
                            data-test={`${testId}-go`}
                        >
                            {next.action}
                            <ArrowRight className="size-4" aria-hidden="true" />
                        </Link>
                    )}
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
        </div>
    );
}
