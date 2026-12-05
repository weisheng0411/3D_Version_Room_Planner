import {
    Archive,
    Armchair,
    BedDouble,
    Check,
    Flower2,
    LampDesk,
    LampFloor,
    Plus,
    RectangleHorizontal,
    Sofa,
    UtensilsCrossed,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { FieldError } from '@/components/site/site-field';
import { cn } from '@/lib/utils';
import type { Option } from '@/types';

/** One titled group of the details form, divided from the next by a rule. */
export function DetailGroup({
    title,
    hint,
    children,
}: {
    title: string;
    hint: string;
    children: ReactNode;
}) {
    return (
        <div className="grid gap-5 border-t border-hairline pt-6">
            <div className="grid gap-1">
                <p className="font-mono text-[11px] tracking-[0.16em] text-umber uppercase">
                    {title}
                </p>
                <p className="text-sm text-umber">{hint}</p>
            </div>
            {children}
        </div>
    );
}

/** Characters used against the limit, warm once it gets close. */
export function CharacterCount({ value, max }: { value: string; max: number }) {
    return (
        <span
            className={cn(
                'font-mono text-[11px] tabular-nums',
                value.length > max * 0.9
                    ? 'text-brand-strong'
                    : 'text-umber/70',
            )}
        >
            {value.length}/{max}
        </span>
    );
}

const CATEGORY_ICONS: Record<string, LucideIcon> = {
    sofa: Sofa,
    chair: Armchair,
    table: UtensilsCrossed,
    bed: BedDouble,
    storage: Archive,
    desk: LampDesk,
    lighting: LampFloor,
    rug: RectangleHorizontal,
    decor: Flower2,
};

/** The furniture types as picture tiles; one is chosen like a radio. */
export function CategoryPicker({
    categories,
    value,
    error,
    onChange,
}: {
    categories: Option[];
    value: string;
    error?: string;
    onChange: (value: string) => void;
}) {
    return (
        <fieldset className="grid gap-2">
            <legend className="mb-2 text-sm font-medium text-espresso">
                Category
            </legend>
            <div
                className={cn(
                    'grid grid-cols-3 gap-2',
                    error &&
                        'rounded-[6px] ring-1 ring-warning/60 ring-offset-4 ring-offset-canvas',
                )}
            >
                {categories.map((category, index) => {
                    const Icon = CATEGORY_ICONS[category.value] ?? Flower2;
                    const isChosen = value === category.value;

                    return (
                        <label
                            key={category.value}
                            className={cn(
                                'relative grid cursor-pointer justify-items-center gap-1.5 rounded-[6px] border bg-paper px-2 py-3 text-center text-sm transition-colors',
                                'has-[:focus-visible]:shadow-[0_0_0_3px_rgb(180_83_42/0.18)]',
                                isChosen
                                    ? 'border-brand bg-brand/[0.06] text-espresso'
                                    : 'border-hairline text-umber hover:border-espresso/30 hover:text-espresso',
                            )}
                        >
                            <input
                                type="radio"
                                id={index === 0 ? 'category' : undefined}
                                name="category"
                                value={category.value}
                                checked={isChosen}
                                onChange={() => onChange(category.value)}
                                aria-describedby={
                                    error ? 'category-error' : undefined
                                }
                                className="sr-only"
                            />
                            <Icon
                                className={cn(
                                    'size-5',
                                    isChosen ? 'text-brand' : 'text-umber/80',
                                )}
                                strokeWidth={1.5}
                                aria-hidden="true"
                            />
                            {category.label}
                            {isChosen && (
                                <Check
                                    className="absolute top-1.5 right-1.5 size-3.5 text-brand"
                                    aria-hidden="true"
                                />
                            )}
                        </label>
                    );
                })}
            </div>
            <FieldError id="category-error" message={error} />
        </fieldset>
    );
}

const CONDITION_HINTS: Record<string, string> = {
    new: 'Unused, from stock or still boxed.',
    second_hand: 'Used before. Note any wear for buyers.',
};

/** New or second-hand, each with a line on what it means. */
export function ConditionPicker({
    conditions,
    value,
    error,
    onChange,
}: {
    conditions: Option[];
    value: string;
    error?: string;
    onChange: (value: string) => void;
}) {
    return (
        <fieldset className="grid gap-2">
            <legend className="mb-2 text-sm font-medium text-espresso">
                Condition
            </legend>
            <div className="grid gap-2 sm:grid-cols-2">
                {conditions.map((condition) => {
                    const isChosen = value === condition.value;

                    return (
                        <label
                            key={condition.value}
                            className={cn(
                                'flex cursor-pointer items-start gap-3 rounded-[6px] border bg-paper p-4 transition-colors',
                                'has-[:focus-visible]:shadow-[0_0_0_3px_rgb(180_83_42/0.18)]',
                                isChosen
                                    ? 'border-brand bg-brand/[0.06]'
                                    : 'border-hairline hover:border-espresso/30',
                            )}
                        >
                            <input
                                type="radio"
                                name="condition"
                                value={condition.value}
                                checked={isChosen}
                                onChange={() => onChange(condition.value)}
                                className="mt-0.5 size-4 shrink-0 accent-[var(--color-brand)]"
                            />
                            <span className="grid gap-0.5">
                                <span className="text-sm font-medium text-espresso">
                                    {condition.label}
                                </span>
                                <span className="text-xs text-umber">
                                    {CONDITION_HINTS[condition.value]}
                                </span>
                            </span>
                        </label>
                    );
                })}
            </div>
            <FieldError id="condition-error" message={error} />
        </fieldset>
    );
}

/** Descriptions under this many characters read as unfinished. */
export const GOOD_DESCRIPTION = 40;
const GREAT_DESCRIPTION = 160;

const PROMPTS = ['Materials', 'Colour & finish', 'Comfort', 'Care', 'Assembly'];

/**
 * Under the description: how complete it reads, and one-click prompts that
 * start a line for anything not yet mentioned.
 */
export function DescriptionGuide({
    value,
    onAdd,
}: {
    value: string;
    onAdd: (prompt: string) => void;
}) {
    const length = value.trim().length;
    const level =
        length >= GREAT_DESCRIPTION
            ? 3
            : length >= GOOD_DESCRIPTION
              ? 2
              : length > 0
                ? 1
                : 0;
    const verdict = [
        'Start with what it’s made of.',
        'A little short. Add a detail or two.',
        'Good. Customers know what they’re getting.',
        'Great. A clear, honest description.',
    ][level];
    const unused = PROMPTS.filter(
        (prompt) => !value.toLowerCase().includes(`${prompt.toLowerCase()}:`),
    );

    return (
        <div className="grid gap-3">
            <div className="flex items-center gap-3">
                <span
                    aria-hidden="true"
                    className="grid w-20 shrink-0 grid-cols-3 gap-1"
                >
                    {[1, 2, 3].map((step) => (
                        <span
                            key={step}
                            className={cn(
                                'h-1 rounded-full transition-colors',
                                level >= step
                                    ? level === 1
                                        ? 'bg-brand/50'
                                        : 'bg-brand'
                                    : 'bg-sand',
                            )}
                        />
                    ))}
                </span>
                <span className="text-xs text-umber" aria-live="polite">
                    {verdict}
                </span>
            </div>
            {unused.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs text-umber">Add a line on:</span>
                    {unused.map((prompt) => (
                        <button
                            key={prompt}
                            type="button"
                            onClick={() => onAdd(prompt)}
                            className="inline-flex h-7 items-center gap-1 rounded-full bg-paper px-2.5 text-xs text-espresso ring-1 ring-hairline transition-colors hover:ring-espresso/30 focus-visible:ring-2 focus-visible:ring-brand/50 focus-visible:outline-none"
                        >
                            <Plus className="size-3" aria-hidden="true" />
                            {prompt}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}
