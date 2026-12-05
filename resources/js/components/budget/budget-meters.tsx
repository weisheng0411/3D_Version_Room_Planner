import type { CategoryTotal } from '@/components/budget/budget-data';
import { cn } from '@/lib/utils';

const digits = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

/**
 * A ringgit amount whose digits roll to their new value. Each digit is a
 * column of 0–9 moved with transform; reduced motion jumps straight there.
 */
export function RollingNumber({
    value,
    className,
}: {
    value: number;
    className?: string;
}) {
    const text = `RM ${Math.round(value).toLocaleString('en-MY')}`;
    const characters = text.split('');

    return (
        <span
            className={cn(
                'inline-flex items-start leading-[1.15] tabular-nums',
                className,
            )}
            aria-label={text}
        >
            {characters.map((character, index) => {
                const key = characters.length - index;

                if (!/\d/.test(character)) {
                    return (
                        <span
                            key={`c${key}`}
                            aria-hidden="true"
                            className="inline-block h-[1.15em]"
                        >
                            {character === ' ' ? ' ' : character}
                        </span>
                    );
                }

                return (
                    <span
                        key={`d${key}`}
                        aria-hidden="true"
                        className="relative inline-block h-[1.15em] overflow-hidden"
                    >
                        <span className="invisible">0</span>
                        <span
                            className="absolute inset-x-0 top-0 flex flex-col transition-transform duration-300 ease-out motion-reduce:transition-none"
                            style={{
                                transform: `translateY(-${Number(character) * 10}%)`,
                            }}
                        >
                            {digits.map((digit) => (
                                <span key={digit} className="h-[1.15em]">
                                    {digit}
                                </span>
                            ))}
                        </span>
                    </span>
                );
            })}
        </span>
    );
}

const tickCount = 48;

/**
 * Layout A: a ring of ticks. The inner ring fills with spend against the
 * budget; anything over budget lights a second, outer ring in warning red.
 * Ticks switch on with opacity only.
 */
export function BudgetRing({
    total,
    budget,
    isLoading = false,
    className,
    children,
}: {
    total: number;
    budget: number;
    isLoading?: boolean;
    className?: string;
    children?: React.ReactNode;
}) {
    const share = budget > 0 ? total / budget : 0;
    const spent = Math.round(Math.min(share, 1) * tickCount);
    const over = Math.round(Math.min(Math.max(share - 1, 0), 1) * tickCount);
    const isOver = share > 1;

    const ring = (radius: number, length: number, lit: number, tone: string) =>
        Array.from({ length: tickCount }, (_, index) => {
            const angle = (index / tickCount) * 360;
            const isLit = !isLoading && index < lit;

            return (
                <line
                    key={index}
                    x1={60}
                    y1={60 - radius}
                    x2={60}
                    y2={60 - radius + length}
                    transform={`rotate(${angle} 60 60)`}
                    strokeWidth={2.2}
                    strokeLinecap="round"
                    className={cn(
                        'transition-opacity duration-200 ease-out motion-reduce:transition-none',
                        isLit ? tone : 'stroke-stone-900',
                    )}
                    opacity={isLit ? 1 : 0.08}
                    style={{ transitionDelay: `${Math.min(index * 5, 250)}ms` }}
                />
            );
        });

    return (
        <div className={cn('relative aspect-square', className)}>
            <svg
                viewBox="0 0 120 120"
                className="absolute inset-0 size-full"
                aria-hidden="true"
            >
                {ring(50, 8, spent, isOver ? 'stroke-warning' : 'stroke-brand')}
                <g
                    opacity={isOver ? 1 : 0}
                    className="transition-opacity duration-300 ease-out motion-reduce:transition-none"
                >
                    {ring(58, 3, over, 'stroke-warning')}
                </g>
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                {children}
            </div>
        </div>
    );
}

const segmentTones = [
    'bg-stone-800',
    'bg-stone-600',
    'bg-brand',
    'bg-stone-400',
    'bg-stone-300',
];

/**
 * Layout B: one bar, a segment per category, a marker at the budget line,
 * and the part past the budget hatched in warning red.
 */
export function BudgetBar({
    categories,
    total,
    budget,
    isLoading = false,
}: {
    categories: CategoryTotal[];
    total: number;
    budget: number;
    isLoading?: boolean;
}) {
    const scale = Math.max(total, budget, 1);
    const budgetAt = (budget / scale) * 100;
    const isOver = total > budget;

    return (
        <div className="grid gap-2">
            <div className="relative h-3 overflow-hidden rounded-full bg-stone-900/[0.06]">
                {!isLoading && (
                    <div className="absolute inset-0 flex gap-px">
                        {categories.map((category, index) => (
                            <div
                                key={category.id}
                                className={cn(
                                    'h-full origin-left animate-grow-x motion-reduce:animate-none',
                                    segmentTones[index % segmentTones.length],
                                )}
                                style={{
                                    width: `${(category.total / scale) * 100}%`,
                                    animationDelay: `${index * 40}ms`,
                                }}
                            />
                        ))}
                    </div>
                )}
                {!isLoading && isOver && (
                    <div
                        className="absolute inset-y-0 right-0 bg-[repeating-linear-gradient(135deg,var(--color-warning)_0_3px,transparent_3px_6px)] opacity-80"
                        style={{ left: `${budgetAt}%` }}
                    />
                )}
            </div>
            <div className="relative h-4 font-mono text-[10px] tracking-[0.12em] text-stone-400 uppercase">
                <span
                    className="absolute top-0 -translate-x-full pr-1.5 whitespace-nowrap"
                    style={{ left: `${budgetAt}%` }}
                >
                    Budget
                </span>
                <span
                    className="absolute -top-[1.35rem] h-4 w-px bg-stone-900"
                    style={{ left: `${budgetAt}%` }}
                />
            </div>
        </div>
    );
}
