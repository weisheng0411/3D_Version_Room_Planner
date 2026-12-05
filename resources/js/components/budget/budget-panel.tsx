import {
    AlertTriangle,
    CheckCircle2,
    ChevronRight,
    PanelRightOpen,
    RotateCcw,
    Wallet,
} from 'lucide-react';
import { useState } from 'react';
import type { BudgetProject } from '@/components/budget/budget-data';
import {
    planResult,
    ringgit,
    summarise,
} from '@/components/budget/budget-data';
import {
    BudgetBar,
    BudgetRing,
    RollingNumber,
} from '@/components/budget/budget-meters';
import {
    BreakdownList,
    ItemList,
    OptimisePlan,
    SlidingTabs,
} from '@/components/budget/budget-sections';
import { springPress, pressable } from '@/lib/motion';
import { cn } from '@/lib/utils';

export type PanelLayout = 'float' | 'dock';
export type PanelStatus = 'loading' | 'ready';
type Tab = 'breakdown' | 'items' | 'optimise';

const tabs: Array<{ value: Tab; label: string }> = [
    { value: 'breakdown', label: 'Breakdown' },
    { value: 'items', label: 'Items' },
    { value: 'optimise', label: 'Optimise' },
];

type Props = {
    project: BudgetProject;
    layout: PanelLayout;
    status: PanelStatus;
    isApplied: boolean;
    onApply: () => void;
    onUndo: () => void;
};

/**
 * The Budget Panel. Two arrangements of the same parts:
 *   float  a glass card hovering over the scene, led by a ring gauge
 *   dock   a full-height side panel, led by figures and one long bar
 * Below `lg` both become a bottom sheet.
 */
export default function BudgetPanel({
    project,
    layout,
    status,
    isApplied,
    onApply,
    onUndo,
}: Props) {
    const [tab, setTab] = useState<Tab>('breakdown');
    const [isCollapsed, setIsCollapsed] = useState(false);
    const [isSheetOpen, setIsSheetOpen] = useState(false);

    const summary = summarise(project);
    const result = planResult(project);
    const isLoading = status === 'loading';
    const isEmpty = !isLoading && project.items.length === 0;
    const isFloat = layout === 'float';
    const canApply = !isLoading && !isEmpty && project.plan.length > 0;

    return (
        <>
            <button
                type="button"
                onClick={() => setIsCollapsed(false)}
                aria-hidden={!isCollapsed}
                tabIndex={isCollapsed ? 0 : -1}
                className={cn(
                    'absolute top-2 right-6 z-20 hidden items-center gap-2 rounded-full bg-white/80 py-2 pr-4 pl-3 text-sm font-medium shadow-[0_12px_32px_-16px_rgba(28,25,23,0.4)] ring-1 ring-stone-900/5 backdrop-blur-xl transition-[opacity,transform] duration-200 ease-out motion-reduce:transition-none lg:flex',
                    isCollapsed
                        ? 'translate-x-0 opacity-100'
                        : 'pointer-events-none translate-x-3 opacity-0',
                )}
            >
                <PanelRightOpen
                    className="size-4 text-brand"
                    aria-hidden="true"
                />
                <span className="tabular-nums">
                    {isLoading ? 'Budget' : ringgit(summary.total)}
                </span>
                {summary.isOver && !isLoading && (
                    <span
                        className="size-1.5 rounded-full bg-warning"
                        aria-label="Over budget"
                    />
                )}
            </button>

            <aside
                aria-label="Budget"
                inert={isCollapsed ? true : undefined}
                className={cn(
                    // Phone: a bottom sheet that peeks until opened.
                    'fixed inset-x-0 bottom-0 z-30 flex max-h-[86dvh] flex-col rounded-t-3xl bg-white/85 shadow-[0_-20px_60px_-30px_rgba(28,25,23,0.45)] ring-1 ring-stone-900/5 backdrop-blur-2xl transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none',
                    !isSheetOpen && 'max-lg:translate-y-[calc(100%-11rem)]',
                    // Desktop.
                    'lg:inset-x-auto lg:max-h-none',
                    isFloat
                        ? 'lg:absolute lg:top-2 lg:right-6 lg:bottom-6 lg:w-[23rem] lg:rounded-[1.75rem] lg:bg-white/70 lg:shadow-[0_30px_80px_-40px_rgba(28,25,23,0.5)]'
                        : 'lg:absolute lg:top-0 lg:right-0 lg:bottom-0 lg:w-[26rem] lg:rounded-none lg:rounded-tl-[1.75rem] lg:border-t lg:border-l lg:border-stone-900/10 lg:bg-white/80 lg:shadow-none lg:ring-0',
                    isCollapsed &&
                        'lg:pointer-events-none lg:translate-x-[calc(100%+2rem)] lg:opacity-0',
                )}
            >
                <button
                    type="button"
                    onClick={() => setIsSheetOpen((open) => !open)}
                    aria-expanded={isSheetOpen}
                    aria-label={
                        isSheetOpen
                            ? 'Lower budget panel'
                            : 'Raise budget panel'
                    }
                    className="flex justify-center pt-2.5 pb-1 lg:hidden"
                >
                    <span className="h-1 w-10 rounded-full bg-stone-900/20" />
                </button>

                <header
                    className={cn(
                        'flex items-center justify-between gap-3 px-5 pb-3 lg:pt-5',
                        !isFloat && 'lg:px-7 lg:pt-7',
                    )}
                >
                    <div className="grid min-w-0 gap-0.5">
                        <span className="flex items-center gap-2 font-mono text-[10px] tracking-[0.18em] text-stone-400 uppercase">
                            <Wallet
                                className="size-3 text-brand"
                                aria-hidden="true"
                            />
                            Budget
                        </span>
                        <h2 className="truncate text-base font-semibold text-stone-900">
                            {project.name}
                        </h2>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                        <span className="rounded-full bg-stone-900/[0.05] px-2.5 py-1 text-[11px] text-stone-500">
                            Sample data
                        </span>
                        <button
                            type="button"
                            onClick={() => setIsCollapsed(true)}
                            aria-label="Collapse budget panel"
                            className={cn(
                                'hidden size-8 place-items-center rounded-full text-stone-500 hover:bg-stone-900/5 hover:text-stone-900 lg:grid',
                                pressable,
                            )}
                        >
                            <ChevronRight
                                className="size-4"
                                aria-hidden="true"
                            />
                        </button>
                    </div>
                </header>

                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
                    <div
                        className={cn(
                            'grid gap-5 px-5 pb-6',
                            !isFloat && 'lg:px-7',
                        )}
                    >
                        {isFloat ? (
                            <FloatSummary
                                total={summary.total}
                                budget={summary.budget}
                                isLoading={isLoading}
                            />
                        ) : (
                            <DockSummary
                                summary={summary}
                                isLoading={isLoading}
                            />
                        )}

                        <StatusLine
                            isLoading={isLoading}
                            isEmpty={isEmpty}
                            isOver={summary.isOver}
                            variance={summary.variance}
                            unknownCount={summary.unknownCount}
                            estimatedCount={summary.estimatedCount}
                        />

                        <SlidingTabs
                            label="Budget views"
                            controls="budget"
                            options={tabs}
                            value={tab}
                            onChange={setTab}
                            variant={isFloat ? 'underline' : 'pill'}
                        />

                        <div
                            key={`${tab}-${status}-${isEmpty}`}
                            role="tabpanel"
                            id={`budget-${tab}`}
                            aria-labelledby={`budget-tab-${tab}`}
                            className="animate-panel-in motion-reduce:animate-none"
                        >
                            {isLoading ? (
                                <SkeletonRows />
                            ) : isEmpty ? (
                                <EmptyState />
                            ) : tab === 'breakdown' ? (
                                <BreakdownList summary={summary} />
                            ) : tab === 'items' ? (
                                <ItemList items={project.items} />
                            ) : (
                                <OptimisePlan
                                    project={project}
                                    result={result}
                                    isApplied={isApplied}
                                    isOver={summary.isOver}
                                />
                            )}
                        </div>
                    </div>
                </div>

                <footer
                    className={cn(
                        'border-t border-stone-900/[0.06] px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]',
                        !isFloat && 'lg:px-7 lg:pb-6',
                    )}
                >
                    {isApplied ? (
                        <div className="flex animate-enter items-center justify-between gap-3 motion-reduce:animate-none">
                            <span className="flex items-center gap-2 text-sm font-medium text-stone-900">
                                <CheckCircle2
                                    className="size-4 text-brand"
                                    aria-hidden="true"
                                />
                                Plan applied
                            </span>
                            <button
                                type="button"
                                onClick={onUndo}
                                className={cn(
                                    'inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium text-stone-700 ring-1 ring-stone-900/15 hover:bg-stone-900/5',
                                    pressable,
                                )}
                            >
                                <RotateCcw
                                    className="size-3.5"
                                    aria-hidden="true"
                                />
                                Undo
                            </button>
                        </div>
                    ) : (
                        <button
                            type="button"
                            onClick={onApply}
                            disabled={!canApply}
                            className={cn(
                                'flex w-full items-center justify-center gap-2 rounded-full bg-brand px-5 py-3 text-sm font-semibold text-white shadow-[0_12px_28px_-14px_rgba(194,65,12,0.8)] hover:bg-brand-strong disabled:bg-stone-900/10 disabled:text-stone-400 disabled:shadow-none',
                                springPress,
                            )}
                        >
                            Apply plan
                            {canApply && (
                                <span className="tabular-nums opacity-80">
                                    · save {ringgit(result.savings)}
                                </span>
                            )}
                        </button>
                    )}
                </footer>
            </aside>
        </>
    );
}

function FloatSummary({
    total,
    budget,
    isLoading,
}: {
    total: number;
    budget: number;
    isLoading: boolean;
}) {
    return (
        <div className="flex items-center gap-5 lg:flex-col lg:gap-4">
            <BudgetRing
                total={total}
                budget={budget}
                isLoading={isLoading}
                className="w-24 shrink-0 lg:w-48"
            >
                <span className="hidden font-mono text-[10px] tracking-[0.18em] text-stone-400 uppercase lg:block">
                    of budget
                </span>
                <span className="text-lg font-semibold text-stone-900 tabular-nums lg:text-3xl">
                    {isLoading
                        ? '—'
                        : `${Math.round((total / Math.max(budget, 1)) * 100)}%`}
                </span>
            </BudgetRing>
            <div className="grid gap-1 lg:justify-items-center lg:text-center">
                <span className="text-xs text-stone-500">Estimated total</span>
                {isLoading ? (
                    <span className="h-9 w-36 animate-pulse rounded-lg bg-stone-900/[0.06]" />
                ) : (
                    <RollingNumber
                        value={total}
                        className="text-3xl font-semibold tracking-tight text-stone-900 lg:text-4xl"
                    />
                )}
                <span className="text-xs text-stone-500 tabular-nums">
                    Budget {ringgit(budget)}
                </span>
            </div>
        </div>
    );
}

function DockSummary({
    summary,
    isLoading,
}: {
    summary: ReturnType<typeof summarise>;
    isLoading: boolean;
}) {
    const figures = [
        { label: 'Budget', value: summary.budget, tone: 'text-stone-900' },
        { label: 'Estimated', value: summary.total, tone: 'text-stone-900' },
        {
            label: summary.isOver ? 'Over by' : 'Left',
            value: Math.abs(summary.variance),
            tone: summary.isOver ? 'text-warning' : 'text-brand',
        },
    ];

    return (
        <div className="grid gap-4">
            <dl className="grid grid-cols-3 divide-x divide-stone-900/10 rounded-2xl bg-white/60 py-3 ring-1 ring-stone-900/[0.06]">
                {figures.map((figure) => (
                    <div key={figure.label} className="grid gap-1 px-3">
                        <dt className="text-[11px] text-stone-500">
                            {figure.label}
                        </dt>
                        <dd
                            className={cn(
                                'text-base font-semibold lg:text-lg',
                                figure.tone,
                            )}
                        >
                            {isLoading ? (
                                <span className="block h-6 w-16 animate-pulse rounded bg-stone-900/[0.06]" />
                            ) : (
                                <RollingNumber value={figure.value} />
                            )}
                        </dd>
                    </div>
                ))}
            </dl>
            <BudgetBar
                categories={summary.categories}
                total={summary.total}
                budget={summary.budget}
                isLoading={isLoading}
            />
        </div>
    );
}

function StatusLine({
    isLoading,
    isEmpty,
    isOver,
    variance,
    unknownCount,
    estimatedCount,
}: {
    isLoading: boolean;
    isEmpty: boolean;
    isOver: boolean;
    variance: number;
    unknownCount: number;
    estimatedCount: number;
}) {
    if (isLoading) {
        return (
            <span className="h-11 animate-pulse rounded-2xl bg-stone-900/[0.05]" />
        );
    }

    if (isEmpty) {
        return (
            <p className="rounded-2xl bg-stone-900/[0.04] px-4 py-3 text-sm text-stone-500">
                No items yet, so nothing to cost.
            </p>
        );
    }

    const caveats = [
        estimatedCount > 0 && `${estimatedCount} estimated`,
        unknownCount > 0 && `${unknownCount} unknown`,
    ].filter(Boolean);

    return (
        <div
            role="status"
            className={cn(
                'grid gap-0.5 rounded-2xl px-4 py-3 text-sm',
                isOver
                    ? 'bg-warning/[0.07] text-warning'
                    : 'bg-brand/[0.07] text-stone-900',
            )}
        >
            <span className="flex items-center gap-2 font-semibold tabular-nums">
                {isOver ? (
                    <AlertTriangle
                        className="size-4 shrink-0"
                        aria-hidden="true"
                    />
                ) : (
                    <CheckCircle2
                        className="size-4 shrink-0 text-brand"
                        aria-hidden="true"
                    />
                )}
                {isOver
                    ? `${ringgit(-variance)} over budget`
                    : variance === 0
                      ? 'Right on budget'
                      : `Within budget · ${ringgit(variance)} left`}
            </span>
            {caveats.length > 0 && (
                <span className="pl-6 text-xs text-stone-500">
                    Includes {caveats.join(' and ')} cost
                    {unknownCount + estimatedCount > 1 ? 's' : ''}
                    {unknownCount > 0 && ', so the real total may be higher'}.
                </span>
            )}
        </div>
    );
}

function SkeletonRows() {
    return (
        <div className="grid gap-4" aria-label="Loading costs">
            {[72, 58, 44, 30].map((width) => (
                <div key={width} className="grid animate-pulse gap-2">
                    <div className="flex justify-between">
                        <span className="h-3.5 w-28 rounded bg-stone-900/[0.07]" />
                        <span className="h-3.5 w-14 rounded bg-stone-900/[0.07]" />
                    </div>
                    <span
                        className="h-1.5 rounded-full bg-stone-900/[0.07]"
                        style={{ width: `${width}%` }}
                    />
                </div>
            ))}
        </div>
    );
}

function EmptyState() {
    return (
        <div className="grid justify-items-center gap-2 rounded-2xl border border-dashed border-stone-900/15 px-6 py-10 text-center">
            <Wallet className="size-6 text-stone-300" aria-hidden="true" />
            <p className="text-sm font-medium text-stone-900">
                Add items to see costs
            </p>
            <p className="max-w-[16rem] text-xs leading-relaxed text-stone-500">
                Place furniture or equipment in the room and each one is priced
                here.
            </p>
        </div>
    );
}
