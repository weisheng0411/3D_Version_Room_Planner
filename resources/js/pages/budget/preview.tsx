import { Head, Link } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import { applyPlan, sampleProject } from '@/components/budget/budget-data';
import BudgetPanel from '@/components/budget/budget-panel';
import type { PanelLayout } from '@/components/budget/budget-panel';
import { SlidingTabs } from '@/components/budget/budget-sections';
import { setSceneView } from '@/components/budget/scene-bridge';
import type { SceneView } from '@/components/budget/scene-bridge';
import VenueScene from '@/components/budget/venue-scene';
import { cn } from '@/lib/utils';
import { home } from '@/routes';

type PreviewState = 'over' | 'within' | 'loading' | 'empty';

const layouts: Array<{ value: PanelLayout; label: string }> = [
    { value: 'float', label: 'A · Float' },
    { value: 'dock', label: 'B · Dock' },
];

const states: Array<{ value: PreviewState; label: string }> = [
    { value: 'over', label: 'Over' },
    { value: 'within', label: 'Within' },
    { value: 'loading', label: 'Loading' },
    { value: 'empty', label: 'Empty' },
];

const views: Array<{ value: SceneView; label: string }> = [
    { value: 'design', label: 'Design view' },
    { value: 'cost', label: 'Cost view' },
];

/**
 * Review page for the Budget Panel, on sample data. The toolbar switches
 * between the two layouts and the four states; it is not part of the product.
 */
export default function BudgetPreview() {
    const [layout, setLayout] = useState<PanelLayout>('float');
    const [state, setState] = useState<PreviewState>('over');
    const [view, setView] = useState<SceneView>('design');

    const isApplied = state === 'within';
    const project =
        state === 'empty'
            ? { ...sampleProject, items: [], plan: [] }
            : isApplied
              ? applyPlan(sampleProject)
              : sampleProject;

    useEffect(() => setSceneView(view), [view]);

    return (
        <>
            <Head title="Budget panel preview" />
            <div className="relative flex min-h-dvh flex-col bg-canvas text-stone-900 lg:h-dvh lg:overflow-hidden">
                <header className="relative z-40 flex flex-wrap items-center justify-between gap-3 px-5 py-4 lg:px-8">
                    <Link
                        href={home()}
                        className="text-[15px] font-semibold tracking-tight"
                    >
                        RoomFit
                    </Link>
                    <div className="flex flex-wrap items-center gap-2 rounded-full bg-stone-900 py-1 pr-1 pl-3.5 text-white">
                        <span className="font-mono text-[10px] tracking-[0.18em] text-white/50 uppercase">
                            Review
                        </span>
                        <ToolbarGroup
                            label="Layout"
                            options={layouts}
                            value={layout}
                            onChange={setLayout}
                        />
                        <ToolbarGroup
                            label="State"
                            options={states}
                            value={state}
                            onChange={setState}
                        />
                    </div>
                </header>

                <div className="relative flex min-h-0 flex-1 flex-col">
                    <main
                        className={cn(
                            'relative flex min-h-0 flex-1 flex-col pb-48 lg:pb-0',
                            layout === 'float'
                                ? 'lg:pr-[25rem]'
                                : 'lg:pr-[26rem]',
                        )}
                    >
                        <div className="flex flex-col items-center gap-2 px-5 pt-2 lg:pt-4">
                            <SlidingTabs
                                label="Scene view"
                                options={views}
                                value={view}
                                onChange={setView}
                                className="w-64 bg-white/60 ring-1 ring-stone-900/5 backdrop-blur"
                            />
                            <p className="text-xs text-stone-500">
                                {view === 'cost'
                                    ? 'Darker floor means a bigger share of the cost.'
                                    : 'Hover an item in the panel to find it in the room.'}
                            </p>
                        </div>
                        <div className="grid min-h-0 flex-1 place-items-center px-4 py-6 lg:px-12">
                            <VenueScene
                                items={state === 'loading' ? [] : project.items}
                                className="h-auto max-h-full w-full max-w-3xl"
                            />
                        </div>
                    </main>

                    <BudgetPanel
                        key={layout}
                        project={project}
                        layout={layout}
                        status={state === 'loading' ? 'loading' : 'ready'}
                        isApplied={isApplied}
                        onApply={() => setState('within')}
                        onUndo={() => setState('over')}
                    />
                </div>
            </div>
        </>
    );
}

function ToolbarGroup<T extends string>({
    label,
    options,
    value,
    onChange,
}: {
    label: string;
    options: Array<{ value: T; label: string }>;
    value: T;
    onChange: (value: T) => void;
}) {
    return (
        <div
            role="radiogroup"
            aria-label={label}
            className="flex rounded-full bg-white/10 p-0.5"
        >
            {options.map((option) => (
                <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={option.value === value}
                    onClick={() => onChange(option.value)}
                    className={cn(
                        'rounded-full px-2.5 py-1 text-xs font-medium transition-colors duration-200 ease-out',
                        option.value === value
                            ? 'bg-white text-stone-900'
                            : 'text-white/70 hover:text-white',
                    )}
                >
                    {option.label}
                </button>
            ))}
        </div>
    );
}
