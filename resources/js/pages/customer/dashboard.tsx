import { Head, Link, usePage } from '@inertiajs/react';
import {
    ArrowRight,
    ArrowUpRight,
    CheckCircle2,
    ImagePlus,
    Plus,
    Ruler,
    Sparkles,
    Store,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import GettingStarted from '@/components/provider/getting-started';
import PhotoFrame, { photos } from '@/components/site/photo-frame';
import { SiteLink } from '@/components/site/site-button';
import { Eyebrow, display } from '@/components/site/site-text';
import EmptyState from '@/components/studio/empty-state';
import ProjectCard, { ProjectPicture } from '@/components/studio/project-card';
import ProjectStatusBadge from '@/components/studio/project-status-badge';
import ModelThumbnail from '@/components/three/model-thumbnail';
import { CUSTOMER_GUIDE_KEY } from '@/hooks/use-guide-visibility';
import { greeting } from '@/lib/greeting';
import { formatMoney } from '@/lib/money';
import { timeAgo } from '@/lib/time';
import { cn } from '@/lib/utils';
import { marketplace } from '@/routes';
import { create as roomFromPhoto } from '@/routes/customer/projects/from-photo';
import { create, index, show } from '@/routes/customer/projects';
import type { DesignProject, Product } from '@/types';

type Props = {
    projectCount: number;
    stats: { pieces: number; planned: number; needsAttention: number };
    recentProjects: DesignProject[];
    newArrivals: Product[];
};

function plural(count: number, word: string): string {
    return `${count} ${word}${count === 1 ? '' : 's'}`;
}

/** The small mono heading every dashboard panel opens with. */
function PanelLabel({ id, children }: { id: string; children: string }) {
    return (
        <h2
            id={id}
            className="font-mono text-[11px] tracking-[0.16em] text-umber uppercase"
        >
            {children}
        </h2>
    );
}

/** The most a room may cost: its budget range's ceiling, or an older typed budget. */
function budgetOf(project: DesignProject): number | null {
    return project.budget_limit ?? project.budget;
}

/** Spent against budget: terracotta while it fits, red once it is over. */
function BudgetBar({
    spent,
    budget,
    tone = 'light',
}: {
    spent: number;
    budget: number;
    tone?: 'light' | 'dark';
}) {
    const isOver = spent > budget;
    const share = budget > 0 ? Math.min(spent / budget, 1) * 100 : 0;

    return (
        <div
            role="meter"
            aria-label="Budget used"
            aria-valuemin={0}
            aria-valuemax={budget}
            aria-valuenow={spent}
            className={cn(
                'h-1.5 overflow-hidden rounded-full',
                tone === 'dark' ? 'bg-paper/15' : 'bg-sand',
            )}
        >
            <div
                className={cn(
                    'h-full rounded-full transition-[width] duration-700',
                    isOver ? 'bg-warning' : 'bg-brand',
                )}
                style={{ width: `${share}%` }}
            />
        </div>
    );
}

const QUICK_STARTS: {
    icon: LucideIcon;
    title: string;
    text: string;
    href: () => { url: string; method: 'get' };
}[] = [
    {
        icon: Ruler,
        title: 'Plan from measurements',
        text: 'Type the room’s length, width and height.',
        href: create,
    },
    {
        icon: ImagePlus,
        title: 'Make a room from a photo',
        text: 'Upload a photo and AI reads the room for you.',
        href: roomFromPhoto,
    },
    {
        icon: Store,
        title: 'Browse real furniture',
        text: 'Every piece is to scale and ready to place.',
        href: marketplace,
    },
];

export default function CustomerDashboard({
    projectCount,
    stats,
    recentProjects,
    newArrivals,
}: Props) {
    const { auth, customerGuide } = usePage().props;
    const firstName = auth.user.name.split(' ')[0];
    const latest = recentProjects[0] ?? null;
    const latestBudget = latest ? budgetOf(latest) : null;
    const budgeted = recentProjects.filter(
        (project) => budgetOf(project) !== null,
    );
    const budgetedSpent = budgeted.reduce(
        (sum, project) => sum + project.total_price,
        0,
    );
    const budgetedTotal = budgeted.reduce(
        (sum, project) => sum + (budgetOf(project) ?? 0),
        0,
    );

    const tiles = [
        {
            label: 'Rooms',
            value: projectCount,
            note: projectCount === 0 ? 'None yet' : 'Design projects',
        },
        {
            label: 'Pieces placed',
            value: stats.pieces,
            note: 'Across all your rooms',
        },
        {
            label: 'Planned spend',
            value: formatMoney(stats.planned),
            note: 'Every placed piece together',
        },
        {
            label: 'Need attention',
            value: stats.needsAttention,
            note:
                stats.needsAttention > 0
                    ? 'Clashing pieces or over budget'
                    : 'Everything fits',
        },
    ];

    return (
        <>
            <Head title="Dashboard" />
            <div className="grid gap-12">
                <section className="relative isolate grid overflow-hidden rounded-[6px] bg-espresso text-paper lg:grid-cols-12">
                    <div className="grid content-end gap-6 p-8 sm:p-12 lg:col-span-7 lg:min-h-[24rem]">
                        <Eyebrow className="text-paper/60">Your rooms</Eyebrow>
                        <h1
                            className={cn(
                                display,
                                'animate-enter text-[clamp(2.75rem,5vw,4.75rem)] leading-[0.95] motion-reduce:animate-none',
                            )}
                        >
                            {greeting()}, {firstName}.
                        </h1>
                        <p className="max-w-md text-lg leading-relaxed text-paper/70">
                            {projectCount === 0
                                ? 'Start with your room’s size and budget. Then place real pieces and watch the total.'
                                : stats.needsAttention > 0
                                  ? `${plural(stats.needsAttention, 'room')} ${stats.needsAttention === 1 ? 'needs' : 'need'} a look: a clash or a budget gone over.`
                                  : `You have ${plural(projectCount, 'design project')}. Pick up where you left off, or start a new room.`}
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

                    {latest ? (
                        <div className="grid content-end gap-5 border-t border-paper/10 p-8 sm:p-12 lg:col-span-5 lg:border-t-0 lg:border-l">
                            <Eyebrow className="text-paper/60">
                                Continue where you left off
                            </Eyebrow>
                            <Link
                                href={show(latest.id)}
                                className="group grid gap-4 rounded-[6px] focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-4 focus-visible:ring-offset-espresso focus-visible:outline-none"
                                data-test="continue-project"
                            >
                                <div className="relative aspect-[16/9] overflow-hidden rounded-[6px] bg-paper/10">
                                    <ProjectPicture project={latest} />
                                    <ProjectStatusBadge
                                        project={latest}
                                        className="absolute top-3 left-3"
                                    />
                                </div>
                                <div className="flex items-end justify-between gap-4">
                                    <div className="grid min-w-0 gap-1">
                                        <p className="truncate font-serif text-2xl leading-tight">
                                            {latest.name}
                                        </p>
                                        <p className="text-sm text-paper/60 tabular-nums">
                                            {plural(
                                                latest.items_count,
                                                'piece',
                                            )}{' '}
                                            · {formatMoney(latest.total_price)}
                                            {latest.updated_at &&
                                                ` · ${timeAgo(latest.updated_at)}`}
                                        </p>
                                    </div>
                                    <span className="inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-paper group-hover:text-brand">
                                        Open
                                        <ArrowRight
                                            className="size-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
                                            aria-hidden="true"
                                        />
                                    </span>
                                </div>
                            </Link>
                            {latestBudget !== null && (
                                <div className="grid gap-2">
                                    <div className="flex justify-between text-xs text-paper/60 tabular-nums">
                                        <span>
                                            {latest.total_price > latestBudget
                                                ? `${formatMoney(latest.total_price - latestBudget)} over budget`
                                                : `${formatMoney(latestBudget - latest.total_price)} left`}
                                        </span>
                                        <span>
                                            of {formatMoney(latestBudget)}
                                        </span>
                                    </div>
                                    <BudgetBar
                                        spent={latest.total_price}
                                        budget={latestBudget}
                                        tone="dark"
                                    />
                                </div>
                            )}
                        </div>
                    ) : (
                        <div className="relative hidden lg:col-span-5 lg:block">
                            <PhotoFrame
                                photo={photos.budgetRoom}
                                className="absolute inset-0"
                                mediaClassName="origin-center animate-push-in motion-reduce:animate-none"
                            />
                        </div>
                    )}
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
                    {tiles.map((tile, index) => (
                        <div
                            key={tile.label}
                            className={cn(
                                'grid min-w-0 gap-1 border-hairline px-5 py-6 sm:px-8',
                                index % 2 === 1 && 'border-l',
                                index >= 2 && 'border-t lg:border-t-0',
                                index === 2 && 'lg:border-l',
                            )}
                        >
                            <dt className="font-mono text-[11px] tracking-[0.16em] text-umber uppercase">
                                {tile.label}
                            </dt>
                            <dd
                                className={cn(
                                    display,
                                    'truncate text-4xl tabular-nums sm:text-5xl',
                                    tile.label === 'Need attention' &&
                                        stats.needsAttention > 0 &&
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
                        aria-labelledby="budget-heading"
                        className="flex flex-col gap-5 rounded-[6px] border border-hairline bg-paper p-6 sm:p-8 lg:col-span-7"
                    >
                        <div className="flex items-baseline justify-between gap-3">
                            <PanelLabel id="budget-heading">
                                Budget by room
                            </PanelLabel>
                            {budgeted.length > 0 && (
                                <span className="font-mono text-xs text-umber tabular-nums">
                                    {budgeted.length}
                                </span>
                            )}
                        </div>
                        {budgeted.length === 0 ? (
                            <p className="flex items-start gap-2.5 py-4 text-sm text-umber">
                                <CheckCircle2
                                    className="mt-0.5 size-5 shrink-0 text-brand"
                                    aria-hidden="true"
                                />
                                {projectCount === 0
                                    ? 'Give your first room a budget and you’ll see what’s left here as you add pieces.'
                                    : 'None of your recent rooms has a budget. Start a new room with one to track it here.'}
                            </p>
                        ) : (
                            <ul className="grid gap-5">
                                {budgeted.map((project) => {
                                    const budget = budgetOf(project) ?? 0;
                                    const isOver = project.total_price > budget;

                                    return (
                                        <li key={project.id}>
                                            <Link
                                                href={show(project.id)}
                                                className="group grid gap-2 rounded-[6px] focus-visible:ring-2 focus-visible:ring-brand/50 focus-visible:outline-none"
                                            >
                                                <div className="flex items-baseline justify-between gap-4 text-sm">
                                                    <span className="truncate font-medium text-espresso group-hover:underline group-hover:decoration-hairline group-hover:underline-offset-4">
                                                        {project.name}
                                                    </span>
                                                    <span
                                                        className={cn(
                                                            'shrink-0 tabular-nums',
                                                            isOver
                                                                ? 'font-medium text-warning'
                                                                : 'text-umber',
                                                        )}
                                                    >
                                                        {formatMoney(
                                                            project.total_price,
                                                        )}{' '}
                                                        / {formatMoney(budget)}
                                                    </span>
                                                </div>
                                                <BudgetBar
                                                    spent={project.total_price}
                                                    budget={budget}
                                                />
                                                <span className="text-xs text-umber tabular-nums">
                                                    {isOver
                                                        ? `${formatMoney(project.total_price - budget)} over. Swap a piece for a cheaper one.`
                                                        : `${formatMoney(budget - project.total_price)} left to spend.`}
                                                </span>
                                            </Link>
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                        {budgeted.length > 1 && (
                            <p className="mt-auto flex items-baseline justify-between gap-4 border-t border-hairline pt-4 text-sm">
                                <span className="text-umber">
                                    Together across these rooms
                                </span>
                                <span
                                    className={cn(
                                        'font-medium tabular-nums',
                                        budgetedSpent > budgetedTotal
                                            ? 'text-warning'
                                            : 'text-espresso',
                                    )}
                                >
                                    {formatMoney(budgetedSpent)} /{' '}
                                    {formatMoney(budgetedTotal)}
                                </span>
                            </p>
                        )}
                    </section>

                    <section
                        aria-labelledby="start-heading"
                        className="grid content-start gap-5 rounded-[6px] border border-hairline bg-paper p-6 sm:p-8 lg:col-span-5"
                    >
                        <PanelLabel id="start-heading">
                            Ways to start
                        </PanelLabel>
                        <ul className="grid divide-y divide-hairline">
                            {QUICK_STARTS.map(
                                ({ icon: Icon, title, text, href }) => (
                                    <li key={title}>
                                        <Link
                                            href={href()}
                                            className="group flex items-center gap-4 py-3.5 focus-visible:ring-2 focus-visible:ring-brand/50 focus-visible:outline-none"
                                        >
                                            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand/[0.08] text-brand transition-colors group-hover:bg-brand group-hover:text-paper">
                                                <Icon
                                                    className="size-[18px]"
                                                    aria-hidden="true"
                                                />
                                            </span>
                                            <span className="grid min-w-0 flex-1 gap-0.5">
                                                <span className="text-sm font-medium text-espresso">
                                                    {title}
                                                </span>
                                                <span className="text-sm text-umber">
                                                    {text}
                                                </span>
                                            </span>
                                            <ArrowRight
                                                className="size-4 shrink-0 text-umber transition-transform group-hover:translate-x-0.5 group-hover:text-espresso motion-reduce:transition-none"
                                                aria-hidden="true"
                                            />
                                        </Link>
                                    </li>
                                ),
                            )}
                        </ul>
                        <p className="flex items-start gap-2 rounded-[6px] bg-canvas p-3 text-sm text-umber">
                            <Sparkles
                                className="mt-0.5 size-4 shrink-0 text-brand"
                                aria-hidden="true"
                            />
                            <span>
                                Inside any room, ask the{' '}
                                <span className="font-medium text-espresso">
                                    AI designer
                                </span>{' '}
                                for a layout in your style and budget.
                            </span>
                        </p>
                    </section>
                </div>

                <section
                    aria-labelledby="recent-heading"
                    className="grid gap-8"
                >
                    <div className="flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-5">
                        <h2
                            id="recent-heading"
                            className={cn(display, 'text-4xl')}
                        >
                            Recent projects
                        </h2>
                        {projectCount > 0 && (
                            <Link
                                href={index()}
                                className="inline-flex items-center gap-1.5 text-sm text-umber hover:text-espresso"
                            >
                                All {plural(projectCount, 'project')}
                                <ArrowRight
                                    className="size-4"
                                    aria-hidden="true"
                                />
                            </Link>
                        )}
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
                    ) : (
                        <ul className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
                            {recentProjects.map((project) => (
                                <li key={project.id}>
                                    <ProjectCard project={project} />
                                </li>
                            ))}
                        </ul>
                    )}
                </section>

                {newArrivals.length > 0 && (
                    <section
                        aria-labelledby="arrivals-heading"
                        className="grid gap-8"
                    >
                        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-5">
                            <div className="grid gap-2">
                                <Eyebrow className="text-umber">
                                    Just listed
                                </Eyebrow>
                                <h2
                                    id="arrivals-heading"
                                    className={cn(display, 'text-4xl')}
                                >
                                    New in the marketplace
                                </h2>
                            </div>
                            <Link
                                href={marketplace()}
                                className="inline-flex items-center gap-1.5 text-sm text-umber hover:text-espresso"
                            >
                                See all furniture
                                <ArrowRight
                                    className="size-4"
                                    aria-hidden="true"
                                />
                            </Link>
                        </div>
                        <ul className="grid grid-cols-2 gap-x-6 gap-y-8 lg:grid-cols-4">
                            {newArrivals.map((product) => (
                                <li key={product.id}>
                                    <Link
                                        href={marketplace({
                                            query: { search: product.name },
                                        })}
                                        className="group grid gap-3 focus-visible:outline-none"
                                    >
                                        <div className="relative overflow-hidden rounded-[6px] ring-1 ring-hairline group-focus-visible:ring-2 group-focus-visible:ring-brand/50">
                                            {product.photo_url ? (
                                                <img
                                                    src={product.photo_url}
                                                    alt=""
                                                    loading="lazy"
                                                    decoding="async"
                                                    className="aspect-square w-full object-cover transition-transform duration-700 group-hover:scale-[1.03] motion-reduce:transition-none"
                                                />
                                            ) : (
                                                <ModelThumbnail
                                                    url={product.model_url}
                                                    imageUrl={
                                                        product.thumbnail_url
                                                    }
                                                    size={{
                                                        length: product.length_m,
                                                        width: product.width_m,
                                                        height: product.height_m,
                                                    }}
                                                    alt=""
                                                    className="aspect-square transition-transform duration-700 group-hover:scale-[1.03] motion-reduce:transition-none"
                                                />
                                            )}
                                            <ArrowUpRight
                                                className="absolute top-3 right-3 size-4 text-espresso opacity-0 transition-opacity group-hover:opacity-100"
                                                aria-hidden="true"
                                            />
                                        </div>
                                        <div className="grid gap-0.5">
                                            <span className="truncate text-sm font-medium text-espresso group-hover:underline group-hover:decoration-hairline group-hover:underline-offset-4">
                                                {product.name}
                                            </span>
                                            <span className="text-sm text-umber tabular-nums">
                                                {formatMoney(product.price)} ·{' '}
                                                {product.category_label}
                                            </span>
                                        </div>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </section>
                )}
            </div>
        </>
    );
}
