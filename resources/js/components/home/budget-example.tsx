import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { RollingNumber } from '@/components/budget/budget-meters';
import PhotoFrame, { photos } from '@/components/site/photo-frame';
import { Eyebrow, SampleTag, display } from '@/components/site/site-text';
import { always, useReveal, useScrollMotion } from '@/lib/scroll-motion';
import { cn } from '@/lib/utils';

const budget = 3800;

const rows = [
    { name: 'Linen sofa, three-seat', price: 1650 },
    {
        name: 'Oak sideboard, new',
        price: 1200,
        swap: { name: 'Teak sideboard, second-hand · 4 km', price: 520 },
    },
    { name: 'Wool rug, 200 × 300 cm', price: 680 },
    { name: 'Floor lamp', price: 450 },
    { name: 'Coffee table', price: 300 },
];

const money = (amount: number) => `RM ${amount.toLocaleString('en-MY')}`;

export default function BudgetExample() {
    const root = useRef<HTMLElement>(null);
    const [isSwapped, setIsSwapped] = useState(false);

    useReveal(root);
    useScrollMotion(
        root,
        (_gsap, ScrollTrigger, element) => {
            ScrollTrigger.create({
                trigger: element.querySelector('[data-receipt]'),
                start: 'top 45%',
                onEnter: () => setIsSwapped(true),
                onLeaveBack: () => setIsSwapped(false),
            });
        },
        always,
    );

    const total = rows.reduce(
        (sum, row) =>
            sum + (isSwapped && row.swap ? row.swap.price : row.price),
        0,
    );
    const isOver = total > budget;

    return (
        <section
            ref={root}
            id="budget"
            className="scroll-mt-16 border-t border-hairline bg-paper text-espresso"
        >
            <div className="mx-auto grid max-w-[90rem] gap-14 px-5 py-24 sm:px-10 lg:grid-cols-12 lg:gap-8 lg:py-36">
                <div className="grid content-start gap-8 lg:col-span-5">
                    <Eyebrow index="04" className="text-umber">
                        Budget
                    </Eyebrow>
                    <h2
                        data-reveal
                        className={cn(
                            display,
                            'text-[clamp(2.5rem,4.6vw,4.75rem)] leading-[1]',
                        )}
                    >
                        Over budget? Swap one piece, keep the room.
                    </h2>
                    <p
                        data-reveal
                        className="max-w-md text-lg leading-relaxed text-umber"
                    >
                        Planova watches the total as you design. When it runs
                        over, it suggests a second-hand piece that looks the
                        part, from a seller nearby.
                    </p>
                    <div
                        data-reveal
                        className="hidden overflow-hidden rounded-[6px] lg:block"
                    >
                        <PhotoFrame
                            photo={photos.budgetRoom}
                            className="aspect-[3/2]"
                        />
                    </div>
                </div>

                <div className="lg:col-span-6 lg:col-start-7">
                    <div
                        data-receipt
                        data-reveal
                        className="grid rounded-[6px] border border-hairline bg-canvas p-6 sm:p-10"
                    >
                        <div className="flex items-center justify-between border-b border-espresso pb-4">
                            <p className="font-serif text-2xl">Living room</p>
                            <SampleTag className="text-umber" />
                        </div>

                        <ul className="grid">
                            {rows.map((row) => {
                                const isReplaced = isSwapped && row.swap;

                                return (
                                    <li
                                        key={row.name}
                                        className="grid border-b border-hairline py-4"
                                    >
                                        <div className="flex items-baseline justify-between gap-6">
                                            <span
                                                className={cn(
                                                    'transition-colors duration-300',
                                                    isReplaced
                                                        ? 'text-umber/50 line-through'
                                                        : '',
                                                )}
                                            >
                                                {row.name}
                                            </span>
                                            <span
                                                className={cn(
                                                    'tabular-nums transition-colors duration-300',
                                                    isReplaced
                                                        ? 'text-umber/50 line-through'
                                                        : 'font-medium',
                                                )}
                                            >
                                                {money(row.price)}
                                            </span>
                                        </div>
                                        {row.swap && (
                                            <div
                                                aria-hidden={!isSwapped}
                                                className={cn(
                                                    'grid transition-[grid-template-rows] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
                                                    isSwapped
                                                        ? 'grid-rows-[1fr]'
                                                        : 'grid-rows-[0fr]',
                                                )}
                                            >
                                                <div className="overflow-hidden">
                                                    <div
                                                        className={cn(
                                                            'flex items-baseline justify-between gap-6 pt-2 text-brand transition-[opacity,transform] delay-150 duration-500 ease-out motion-reduce:transition-none',
                                                            isSwapped
                                                                ? 'translate-y-0 opacity-100'
                                                                : '-translate-y-2 opacity-0',
                                                        )}
                                                    >
                                                        <span className="font-medium">
                                                            ↳ {row.swap.name}
                                                        </span>
                                                        <span className="font-semibold tabular-nums">
                                                            {money(
                                                                row.swap.price,
                                                            )}
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>
                                        )}
                                    </li>
                                );
                            })}
                        </ul>

                        <div className="grid gap-1 pt-6">
                            <div className="flex items-baseline justify-between text-sm text-umber">
                                <span>Budget</span>
                                <span className="tabular-nums">
                                    {money(budget)}
                                </span>
                            </div>
                            <div className="flex items-baseline justify-between gap-4">
                                <span className="font-serif text-2xl">
                                    Total
                                </span>
                                <RollingNumber
                                    value={total}
                                    className="font-serif text-5xl"
                                />
                            </div>
                        </div>

                        <p
                            role="status"
                            className={cn(
                                'mt-6 flex items-center gap-2 rounded-[6px] px-4 py-3 text-sm font-medium transition-colors duration-300',
                                isOver
                                    ? 'bg-warning/10 text-warning'
                                    : 'bg-brand/10 text-brand-strong',
                            )}
                        >
                            {isOver ? (
                                <AlertTriangle
                                    className="size-4 shrink-0"
                                    aria-hidden="true"
                                />
                            ) : (
                                <CheckCircle2
                                    className="size-4 shrink-0"
                                    aria-hidden="true"
                                />
                            )}
                            <span className="tabular-nums">
                                {isOver
                                    ? `${money(total - budget)} over budget`
                                    : `Within budget · ${money(budget - total)} to spare`}
                            </span>
                        </p>

                        <button
                            type="button"
                            onClick={() => setIsSwapped((swapped) => !swapped)}
                            className="mt-4 justify-self-start text-sm text-umber underline decoration-hairline underline-offset-4 hover:text-espresso"
                        >
                            {isSwapped
                                ? 'Show the original list'
                                : 'Show the swap'}
                        </button>
                    </div>
                </div>
            </div>
        </section>
    );
}
