import {
    ArrowRight,
    Flower2,
    HelpCircle,
    Lightbulb,
    Lock,
    Mic,
    Presentation,
    Sparkles,
    Speaker,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type {
    BudgetItem,
    BudgetProject,
    BudgetSummary,
    CategoryId,
    PlanResult,
    Priority,
} from '@/components/budget/budget-data';
import { ringgit } from '@/components/budget/budget-data';
import { highlightItem } from '@/components/budget/scene-bridge';
import { cn } from '@/lib/utils';

/**
 * A row of options with an indicator that slides to the chosen one.
 * `underline` is a quiet tab strip; `pill` is a segmented control.
 */
export function SlidingTabs<T extends string>({
    options,
    value,
    onChange,
    variant = 'pill',
    label,
    controls,
    className,
}: {
    options: Array<{ value: T; label: string }>;
    value: T;
    onChange: (value: T) => void;
    variant?: 'underline' | 'pill';
    label: string;
    /** Prefix for tab panel ids, when the options are real tabs. */
    controls?: string;
    className?: string;
}) {
    const index = Math.max(
        0,
        options.findIndex((option) => option.value === value),
    );
    const isPill = variant === 'pill';

    return (
        <div
            role={controls ? 'tablist' : 'radiogroup'}
            aria-label={label}
            className={cn(
                'relative grid',
                isPill
                    ? 'rounded-full bg-stone-900/[0.05] p-1'
                    : 'border-b border-stone-900/10',
                className,
            )}
            style={{
                gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))`,
            }}
        >
            <span
                aria-hidden="true"
                className={cn(
                    'absolute transition-transform duration-[250ms] ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none',
                    isPill
                        ? 'inset-y-1 left-1 rounded-full bg-white shadow-sm ring-1 ring-stone-900/5'
                        : '-bottom-px left-0 h-0.5 rounded-full bg-brand',
                )}
                style={{
                    width: isPill
                        ? `calc((100% - 0.5rem) / ${options.length})`
                        : `${100 / options.length}%`,
                    transform: `translateX(${index * 100}%)`,
                }}
            />
            {options.map((option) => {
                const isActive = option.value === value;

                return (
                    <button
                        key={option.value}
                        type="button"
                        role={controls ? 'tab' : 'radio'}
                        id={
                            controls
                                ? `${controls}-tab-${option.value}`
                                : undefined
                        }
                        aria-controls={
                            controls ? `${controls}-${option.value}` : undefined
                        }
                        aria-selected={controls ? isActive : undefined}
                        aria-checked={controls ? undefined : isActive}
                        onClick={() => onChange(option.value)}
                        className={cn(
                            'relative z-10 rounded-full text-[13px] font-medium whitespace-nowrap transition-colors duration-200 ease-out focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:outline-none',
                            isPill ? 'px-3 py-1.5' : 'pt-1 pb-3',
                            isActive
                                ? 'text-stone-900'
                                : 'text-stone-500 hover:text-stone-800',
                        )}
                    >
                        {option.label}
                    </button>
                );
            })}
        </div>
    );
}

const barTones: Record<Priority, string> = {
    locked: 'bg-stone-800',
    essential: 'bg-stone-500',
    flexible: 'bg-brand',
    optional: 'bg-stone-300',
};

/** Categories as bars, largest first, sized against the largest. */
export function BreakdownList({ summary }: { summary: BudgetSummary }) {
    const largest = Math.max(
        1,
        ...summary.categories.map((category) => category.total),
    );

    return (
        <ul className="grid gap-4">
            {summary.categories.map((category, index) => (
                <li key={category.id} className="grid gap-1.5">
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                        <span className="text-stone-700">{category.label}</span>
                        <span className="font-medium text-stone-900 tabular-nums">
                            {ringgit(category.total)}
                        </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-stone-900/[0.06]">
                        <div
                            className={cn(
                                'h-full origin-left animate-grow-x rounded-full motion-reduce:animate-none',
                                barTones[category.priority],
                            )}
                            style={{
                                width: `${(category.total / largest) * 100}%`,
                                animationDelay: `${index * 45}ms`,
                            }}
                        />
                    </div>
                    <span className="text-[11px] text-stone-400">
                        {Math.round(
                            (category.total / Math.max(summary.total, 1)) * 100,
                        )}
                        % of the total · {priorityLabel[category.priority]}
                    </span>
                </li>
            ))}
        </ul>
    );
}

const priorityLabel: Record<Priority, string> = {
    locked: 'Locked',
    essential: 'Essential',
    flexible: 'Flexible',
    optional: 'Optional',
};

export function PriorityBadge({ priority }: { priority: Priority }) {
    return (
        <span
            className={cn(
                'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium',
                priority === 'locked' && 'bg-stone-900 text-white',
                priority === 'essential' &&
                    'text-stone-800 ring-1 ring-stone-900/25',
                priority === 'flexible' && 'bg-brand/10 text-brand',
                priority === 'optional' &&
                    'border border-dashed border-stone-400 text-stone-500',
            )}
        >
            {priority === 'locked' && (
                <Lock className="size-2.5" aria-hidden="true" />
            )}
            {priorityLabel[priority]}
        </span>
    );
}

const categoryIcons: Record<CategoryId, LucideIcon> = {
    stage: Presentation,
    sound: Speaker,
    lighting: Lightbulb,
    decoration: Flower2,
    other: Sparkles,
};

const itemIcons: Record<string, LucideIcon> = {
    mics: Mic,
};

/** Each card lights up its object in the scene on hover or focus. */
export function ItemList({ items }: { items: BudgetItem[] }) {
    return (
        <ul className="grid gap-2" onMouseLeave={() => highlightItem(null)}>
            {items.map((item, index) => {
                const Icon = itemIcons[item.id] ?? categoryIcons[item.category];
                const show = () => highlightItem(item.sceneId ?? null);

                return (
                    <li
                        key={item.id}
                        tabIndex={0}
                        onMouseEnter={show}
                        onFocus={show}
                        onBlur={() => highlightItem(null)}
                        className="group grid animate-panel-in grid-cols-[2.75rem_1fr_auto] items-center gap-3 rounded-2xl bg-white/60 p-2.5 ring-1 ring-stone-900/[0.06] transition-[background-color,box-shadow] duration-200 ease-out outline-none hover:bg-white hover:shadow-[0_8px_24px_-12px_rgba(28,25,23,0.25)] focus-visible:ring-2 focus-visible:ring-brand/40 motion-reduce:animate-none"
                        style={{
                            animationDelay: `${Math.min(index * 30, 210)}ms`,
                        }}
                    >
                        <span className="grid size-11 place-items-center rounded-xl bg-canvas text-stone-500 ring-1 ring-stone-900/5 transition-colors duration-200 group-hover:text-brand">
                            <Icon className="size-5" aria-hidden="true" />
                        </span>
                        <span className="grid min-w-0 gap-1">
                            <span className="truncate text-sm font-medium text-stone-900">
                                {item.name}
                            </span>
                            <span className="flex flex-wrap items-center gap-1.5">
                                <PriorityBadge priority={item.priority} />
                                {item.source === 'estimated' && (
                                    <span className="text-[11px] text-stone-500">
                                        Estimated
                                    </span>
                                )}
                            </span>
                        </span>
                        <span className="text-right text-sm font-semibold tabular-nums">
                            {item.price === null ? (
                                <span className="inline-flex items-center gap-1 font-medium text-stone-400">
                                    <HelpCircle
                                        className="size-3.5"
                                        aria-hidden="true"
                                    />
                                    Unknown
                                </span>
                            ) : (
                                <span className="text-stone-900">
                                    {ringgit(item.price)}
                                </span>
                            )}
                        </span>
                    </li>
                );
            })}
        </ul>
    );
}

/** The plan as a before → after card, or a calm note when there's nothing to do. */
export function OptimisePlan({
    project,
    result,
    isApplied,
    isOver,
}: {
    project: BudgetProject;
    result: PlanResult;
    isApplied: boolean;
    isOver: boolean;
}) {
    if (project.plan.length === 0) {
        return (
            <div className="grid gap-2 rounded-2xl bg-white/60 p-5 text-sm ring-1 ring-stone-900/[0.06]">
                <p className="font-medium text-stone-900">
                    {isApplied ? 'Plan applied.' : 'Nothing to optimise.'}
                </p>
                <p className="text-stone-500">
                    {isOver
                        ? 'No cheaper option keeps the locked items. Try raising the budget.'
                        : 'The room fits the budget as designed.'}
                </p>
            </div>
        );
    }

    return (
        <div className="grid gap-3">
            {project.plan.map((step) => {
                const before = project.items.find(
                    (item) => item.id === step.itemId,
                );

                return (
                    <article
                        key={step.itemId}
                        className="grid gap-4 rounded-2xl bg-white/70 p-4 ring-1 ring-stone-900/[0.06]"
                    >
                        <div className="flex items-center justify-between gap-3">
                            <span className="rounded-full bg-brand px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-white uppercase">
                                {step.action}
                            </span>
                            <span className="text-sm font-semibold text-brand tabular-nums">
                                Save{' '}
                                {ringgit((before?.price ?? 0) - step.price)}
                            </span>
                        </div>
                        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                            <div className="grid gap-0.5">
                                <span className="text-[11px] text-stone-400 uppercase">
                                    Before
                                </span>
                                <span className="text-sm text-stone-600">
                                    {before?.name}
                                </span>
                                <s className="text-sm text-stone-400 tabular-nums decoration-warning/60">
                                    {ringgit(before?.price ?? 0)}
                                </s>
                            </div>
                            <ArrowRight
                                className="size-4 text-stone-300"
                                aria-hidden="true"
                            />
                            <div className="grid gap-0.5">
                                <span className="text-[11px] text-stone-400 uppercase">
                                    After
                                </span>
                                <span className="text-sm font-medium text-stone-900">
                                    {step.name}
                                </span>
                                <span className="text-sm font-semibold text-stone-900 tabular-nums">
                                    {ringgit(step.price)}
                                </span>
                            </div>
                        </div>
                        <p className="text-xs leading-relaxed text-stone-500">
                            {step.note}
                        </p>
                    </article>
                );
            })}

            <dl className="grid grid-cols-2 gap-2">
                <div className="grid gap-1 rounded-2xl bg-white/60 p-4 ring-1 ring-stone-900/[0.06]">
                    <dt className="text-[11px] text-stone-400 uppercase">
                        Optimised total
                    </dt>
                    <dd className="text-lg font-semibold text-stone-900 tabular-nums">
                        {ringgit(result.total)}
                    </dd>
                </div>
                <div className="grid gap-1 rounded-2xl bg-white/60 p-4 ring-1 ring-stone-900/[0.06]">
                    <dt className="text-[11px] text-stone-400 uppercase">
                        Design kept
                    </dt>
                    <dd className="text-lg font-semibold text-stone-900 tabular-nums">
                        {Math.round(result.designKept * 100)}%
                        <span className="block text-xs font-normal text-stone-500">
                            {result.categoriesKept} of {result.categoryCount}{' '}
                            categories
                        </span>
                    </dd>
                </div>
            </dl>
        </div>
    );
}
