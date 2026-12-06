import { Head, Link, usePage } from '@inertiajs/react';
import {
    ArrowRight,
    CheckCircle2,
    PieChart,
    Plus,
    Ruler,
    Store,
} from 'lucide-react';
import { useState } from 'react';
import GettingStarted from '@/components/provider/getting-started';
import { SiteLink } from '@/components/site/site-button';
import { Eyebrow, display } from '@/components/site/site-text';
import EmptyState from '@/components/studio/empty-state';
import ProjectCard from '@/components/studio/project-card';
import { CUSTOMER_GUIDE_KEY } from '@/hooks/use-guide-visibility';
import { greeting } from '@/lib/greeting';
import { formatMoney } from '@/lib/money';
import { cn } from '@/lib/utils';
import { marketplace } from '@/routes';
import { create, index } from '@/routes/customer/projects';
import type { DesignProject } from '@/types';

type AttentionItem = {
    project_id: number;
    name: string;
    issue: string;
    action: string;
    href: string;
    tone: 'warning' | 'brand' | 'muted';
};

type Spending = {
    category: string;
    label: string;
    amount: number;
    pieces: number;
};

type Props = {
    projectCount: number;
    stats: {
        rooms: number;
        pieces: number;
        plannedValue: number;
        budgeted: number;
        withinBudget: number;
        fitIssues: number;
    };
    attention: AttentionItem[];
    spending: Spending[];
    recentProjects: DesignProject[];
};

type Filter = 'all' | 'over' | 'within';

const plural = (count: number, word: string) =>
    `${count} ${word}${count === 1 ? '' : 's'}`;

/** Whether a project's furniture costs more than its budget allows. */
const isOverBudget = (project: DesignProject) =>
    project.budget_limit !== null && project.total_price > project.budget_limit;

/** Mono caption used above every panel on this page. */
function PanelLabel({ id, children }: { id?: string; children: string }) {
    return (
        <h2
            id={id}
            className="font-mono text-[11px] tracking-[0.16em] text-umber uppercase"
        >
            {children}
        </h2>
    );
}

export default function CustomerDashboard({
    projectCount,
    stats,
    attention,
    spending,
    recentProjects,
}: Props) {
    const { auth, customerGuide } = usePage().props;
    const firstName = auth.user.name.split(' ')[0];
    const [filter, setFilter] = useState<Filter>('all');

    const overCount = recentProjects.filter(isOverBudget).length;
    const shown = recentProjects.filter((project) =>
        filter === 'all'
            ? true
            : filter === 'over'
              ? isOverBudget(project)
              : project.budget_limit !== null && !isOverBudget(project),
    );
    const biggestSpend = spending[0]?.amount ?? 1;
    const tiles = [
        {
            label: 'Rooms',
            value: stats.rooms,
            note:
                stats.rooms === 0 ? 'Start your first one' : 'Design projects',
        },
        {
            label: 'Pieces placed',
            value: stats.pieces,
            note: 'Real marketplace furniture',
        },
        {
            label: 'Within budget',
            value: stats.withinBudget,
            note:
                stats.budgeted === 0
                    ? 'No budgets set yet'
                    : `of ${plural(stats.budgeted, 'room')} with a budget`,
        },
        {
            label: 'Fit issues',
            value: stats.fitIssues,
            note:
                stats.fitIssues === 0
                    ? 'Everything fits'
                    : 'Pieces through a wall',
        },
    ];

    return (
        <>
            <Head title="Dashboard" />
            <div className="grid gap-12">
                <section className="relative isolate grid overflow-hidden rounded-[6px] bg-espresso text-paper lg:grid-cols-12">
                    <div className="grid content-end gap-6 p-8 sm:p-12 lg:col-span-7">
                        <Eyebrow className="text-paper/60">Your rooms</Eyebrow>
                        <h1
                            className={cn(
                                display,
                                'animate-enter text-[clamp(2.75rem,5vw,4.5rem)] leading-[0.95] motion-reduce:animate-none',
                            )}
                        >
                            {greeting()}, {firstName}.
                        </h1>
                        <p className="max-w-md text-lg leading-relaxed text-paper/70">
                            {projectCount === 0
                                ? 'Start with your room’s size and budget. Then place real pieces and watch the total.'
                                : attention.length > 0
                                  ? `You have ${plural(projectCount, 'room')}. A few things below need a look.`
                                  : `You have ${plural(projectCount, 'room')}, all on track. Pick up where you left off, or start a new one.`}
                        </p>
                        <div className="flex flex-wrap gap-3">
                            <SiteLink
                                href={create()}
                                scale="lg"
                                data-test="new-project-button"
                            >
                                <Plus className="size-5" aria-hidden="true" />
                                New Design Project
                            </SiteLink>
                            <SiteLink
                                href={marketplace()}
                                scale="lg"
                                variant="light"
                            >
                                <Store className="size-5" aria-hidden="true" />
                                Browse furniture
                            </SiteLink>
                        </div>
                    </div>
                    <div className="grid content-end gap-6 border-t border-paper/10 p-8 sm:p-12 lg:col-span-5 lg:border-t-0 lg:border-l">
                        <div className="grid gap-2">
                            <Eyebrow className="text-paper/60">
                                Furniture planned
                            </Eyebrow>
                            <p
                                className={cn(
                                    display,
                                    'text-5xl tabular-nums sm:text-6xl',
                                )}
                            >
                                {formatMoney(stats.plannedValue)}
                            </p>
                            <p className="text-sm text-paper/60">
                                Total price of the{' '}
                                {plural(stats.pieces, 'piece')} across your
                                rooms.
                            </p>
                        </div>
                        <div className="grid gap-2">
                            <div className="flex justify-between text-xs text-paper/60 tabular-nums">
                                <span>Rooms within budget</span>
                                <span>
                                    {stats.withinBudget} / {stats.budgeted}
                                </span>
                            </div>
                            <div className="h-1.5 overflow-hidden rounded-full bg-paper/15">
                                <div
                                    className="h-full rounded-full bg-brand transition-[width] duration-700"
                                    style={{
                                        width: `${stats.budgeted > 0 ? (stats.withinBudget / stats.budgeted) * 100 : 0}%`,
                                    }}
                                />
                            </div>
                        </div>
                    </div>
                </section>

                {customerGuide && (
                    <GettingStarted
                        steps={customerGuide}
                        heading="Your first room in four steps"
                        doneText="Your room is planned and saved. Start another, or keep refining it."
                        storageKey={CUSTOMER_GUIDE_KEY}
                        testId="customer-guide"
                    />
                )}

                <dl className="grid grid-cols-2 overflow-hidden rounded-[6px] border border-hairline bg-paper lg:grid-cols-4">
                    {tiles.map((tile, position) => (
                        <div
                            key={tile.label}
                            className={cn(
                                'grid gap-1 border-hairline px-5 py-6 sm:px-8',
                                position % 2 === 1 && 'border-l',
                                position >= 2 && 'border-t lg:border-t-0',
                                position === 2 && 'lg:border-l',
                            )}
                        >
                            <dt className="font-mono text-[11px] tracking-[0.16em] text-umber uppercase">
                                {tile.label}
                            </dt>
                            <dd
                                className={cn(
                                    display,
                                    'text-5xl tabular-nums sm:text-6xl',
                                    tile.label === 'Fit issues' &&
                                        tile.value > 0 &&
                                        'text-warning',
                                )}
                            >
                                {tile.value}
                            </dd>
                            <dd className="text-xs text-umber">{tile.note}</dd>
                        </div>
                    ))}
                </dl>

                <div className="grid gap-6 lg:grid-cols-12">
                    <section
                        aria-labelledby="attention-heading"
                        className="grid content-start gap-5 rounded-[6px] border border-hairline bg-paper p-6 sm:p-8 lg:col-span-7"
                    >
                        <div className="flex items-baseline justify-between gap-3">
                            <PanelLabel id="attention-heading">
                                Needs your attention
                            </PanelLabel>
                            {attention.length > 0 && (
                                <span className="font-mono text-xs text-umber tabular-nums">
                                    {attention.length}
                                </span>
                            )}
                        </div>
                        {attention.length === 0 ? (
                            <p className="flex items-center gap-2.5 py-6 text-sm text-umber">
                                <CheckCircle2
                                    className="size-5 shrink-0 text-brand"
                                    aria-hidden="true"
                                />
                                {stats.rooms === 0
                                    ? 'Nothing yet. Your rooms’ to-dos appear here.'
                                    : 'Every room fits and is within budget. Nice work.'}
                            </p>
                        ) : (
                            <ul className="grid divide-y divide-hairline">
                                {attention.map((item) => (
                                    <li
                                        key={item.project_id}
                                        className="flex items-center gap-4 py-3.5 first:pt-0 last:pb-0"
                                    >
                                        <span
                                            aria-hidden="true"
                                            className={cn(
                                                'size-2 shrink-0 rounded-full',
                                                item.tone === 'warning' &&
                                                    'bg-warning',
                                                item.tone === 'brand' &&
                                                    'bg-brand',
                                                item.tone === 'muted' &&
                                                    'bg-umber/30',
                                            )}
                                        />
                                        <div className="grid min-w-0 flex-1 gap-0.5">
                                            <span className="truncate text-sm font-medium text-espresso">
                                                {item.name}
                                            </span>
                                            <span className="text-sm text-umber">
                                                {item.issue}
                                            </span>
                                        </div>
                                        <Link
                                            href={item.href}
                                            className={cn(
                                                'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[6px] px-3 text-sm font-medium transition-colors',
                                                item.tone === 'brand'
                                                    ? 'bg-brand text-white hover:bg-brand-strong'
                                                    : 'text-espresso ring-1 ring-espresso/20 ring-inset hover:bg-espresso hover:text-paper',
                                            )}
                                        >
                                            {item.action}
                                            <ArrowRight
                                                className="size-3.5"
                                                aria-hidden="true"
                                            />
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>

                    <section
                        aria-labelledby="spending-heading"
                        className="grid content-start gap-5 rounded-[6px] border border-hairline bg-paper p-6 sm:p-8 lg:col-span-5"
                    >
                        <div className="flex items-center justify-between gap-3">
                            <PanelLabel id="spending-heading">
                                Where your budget goes
                            </PanelLabel>
                            <PieChart
                                className="size-4 text-umber"
                                aria-hidden="true"
                            />
                        </div>
                        {spending.length === 0 ? (
                            <p className="py-6 text-sm text-umber">
                                Nothing placed yet. Once your rooms have
                                furniture, you’ll see what each kind costs.
                            </p>
                        ) : (
                            <ol className="grid gap-4">
                                {spending.map((kind) => (
                                    <li
                                        key={kind.category}
                                        className="grid gap-1.5"
                                    >
                                        <div className="flex items-baseline justify-between gap-3 text-sm">
                                            <span className="flex min-w-0 items-baseline gap-2.5">
                                                <span className="truncate font-medium text-espresso">
                                                    {kind.label}
                                                </span>
                                                <span className="text-xs text-umber tabular-nums">
                                                    {plural(
                                                        kind.pieces,
                                                        'piece',
                                                    )}
                                                </span>
                                            </span>
                                            <span className="shrink-0 font-medium tabular-nums">
                                                {formatMoney(kind.amount)}
                                            </span>
                                        </div>
                                        <div className="h-1.5 overflow-hidden rounded-full bg-sand">
                                            <div
                                                className="h-full rounded-full bg-brand"
                                                style={{
                                                    width: `${(kind.amount / biggestSpend) * 100}%`,
                                                }}
                                            />
                                        </div>
                                    </li>
                                ))}
                            </ol>
                        )}
                    </section>
                </div>

                <section
                    aria-labelledby="recent-heading"
                    className="grid gap-6"
                >
                    <div className="flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-5">
                        <h2
                            id="recent-heading"
                            className={cn(display, 'text-4xl')}
                        >
                            Recent projects
                        </h2>
                        <div className="flex flex-wrap items-center gap-4">
                            {recentProjects.length > 0 && (
                                <div
                                    role="group"
                                    aria-label="Filter projects"
                                    className="inline-flex rounded-[6px] bg-paper p-1 ring-1 ring-hairline"
                                >
                                    {(
                                        [
                                            [
                                                'all',
                                                'All',
                                                recentProjects.length,
                                            ],
                                            [
                                                'within',
                                                'Within budget',
                                                recentProjects.filter(
                                                    (project) =>
                                                        project.budget_limit !==
                                                            null &&
                                                        !isOverBudget(project),
                                                ).length,
                                            ],
                                            ['over', 'Over budget', overCount],
                                        ] as const
                                    ).map(([value, label, count]) => (
                                        <button
                                            key={value}
                                            type="button"
                                            onClick={() => setFilter(value)}
                                            aria-pressed={filter === value}
                                            className={cn(
                                                'inline-flex h-8 items-center gap-1.5 rounded-[4px] px-3 text-sm transition-colors',
                                                filter === value
                                                    ? 'bg-espresso text-paper'
                                                    : 'text-umber hover:text-espresso',
                                            )}
                                        >
                                            {label}
                                            <span className="font-mono text-xs tabular-nums opacity-70">
                                                {count}
                                            </span>
                                        </button>
                                    ))}
                                </div>
                            )}
                            <Link
                                href={index()}
                                className="inline-flex items-center gap-1.5 text-sm text-umber hover:text-espresso"
                            >
                                {projectCount > recentProjects.length
                                    ? `All ${projectCount} projects`
                                    : 'My Design Projects'}
                                <ArrowRight
                                    className="size-4"
                                    aria-hidden="true"
                                />
                            </Link>
                        </div>
                    </div>

                    {recentProjects.length === 0 ? (
                        <EmptyState
                            icon={Ruler}
                            title="No rooms yet"
                            text="A project is one room: typed from its measurements, or built from a photo."
                            action={
                                <SiteLink href={create()} variant="dark">
                                    <Plus
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                    Create your first room
                                </SiteLink>
                            }
                        />
                    ) : shown.length === 0 ? (
                        <p className="rounded-[6px] border border-dashed border-espresso/25 px-6 py-12 text-center text-sm text-umber">
                            No recent rooms{' '}
                            {filter === 'over'
                                ? 'are over budget.'
                                : 'are within a budget yet.'}
                        </p>
                    ) : (
                        <ul className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
                            {shown.map((project) => (
                                <li key={project.id}>
                                    <ProjectCard project={project} />
                                </li>
                            ))}
                        </ul>
                    )}
                </section>
            </div>
        </>
    );
}
