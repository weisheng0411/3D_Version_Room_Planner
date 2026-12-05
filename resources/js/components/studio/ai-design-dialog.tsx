import { useHttp } from '@inertiajs/react';
import {
    ArrowLeft,
    Check,
    Info,
    RefreshCw,
    Sparkles,
    TriangleAlert,
} from 'lucide-react';
import type { FormEvent } from 'react';
import { useState } from 'react';
import { SiteButton } from '@/components/site/site-button';
import { FieldError } from '@/components/site/site-field';
import { display } from '@/components/site/site-text';
import ModelThumbnail from '@/components/three/model-thumbnail';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogTitle,
} from '@/components/ui/dialog';
import type { PieceState } from '@/lib/three/editor-scene';
import { formatMoney } from '@/lib/money';
import { cn } from '@/lib/utils';
import { designSuggestions } from '@/routes/customer/projects';
import type { Product } from '@/types';

/** One piece the AI placed, already checked and priced by the server. */
export type SuggestedItem = {
    product_id: number;
    name: string;
    category: string;
    condition: 'new' | 'second_hand';
    price: number;
    x: number;
    y: number;
    z: number;
    rotation: number;
    reason: string;
};

type DesignOption = {
    title: string;
    concept: string;
    zones: string[];
    tips: string[];
    items: SuggestedItem[];
    cost: {
        new_items: number;
        existing_items: number;
        total: number;
        budget: number | null;
        remaining: number | null;
        is_over_budget: boolean;
    };
    warnings: string[];
};

type Suggestions = {
    options: DesignOption[];
    missing_information: string[];
};

type Preferences = {
    style: string;
    colours: string[];
    required_products: number[];
    condition: 'any' | 'new' | 'second_hand';
    needs: string[];
};

type Choice = { value: string; label: string };

/** The fixed choices the form offers; the server accepts only these. */
export type DesignChoices = {
    styles: Choice[];
    colours: Choice[];
    needs: Choice[];
};

type Props = {
    open: boolean;
    onClose: () => void;
    projectId: number;
    /** The room size the editor measured, or null while it is loading. */
    roomSize: { length: number; width: number; height: number } | null;
    /** What is in the room right now; the AI keeps these where they are. */
    pieces: PieceState[];
    choices: DesignChoices;
    /** The marketplace furniture the customer can insist on. */
    products: Product[];
    onApply: (items: SuggestedItem[]) => void;
};

const MAX_COLOURS = 3;

const MAX_PICKED_PRODUCTS = 8;

const conditionOptions = [
    { value: 'any', label: 'New and second-hand' },
    { value: 'new', label: 'New only' },
    { value: 'second_hand', label: 'Second-hand only' },
];

/**
 * Ask the AI for two or three furniture layouts, compare them, and apply
 * one to the editor. Applying only adds pieces to the unsaved layout, so
 * the customer can still move them, remove them, or not save.
 */
export default function AiDesignDialog({
    open,
    onClose,
    projectId,
    roomSize,
    pieces,
    choices,
    products,
    onApply,
}: Props) {
    const http = useHttp<Preferences, Suggestions>({
        style: '',
        colours: [],
        required_products: [],
        condition: 'any',
        needs: [],
    });
    const [suggestions, setSuggestions] = useState<Suggestions | null>(null);
    // AI failures come back as a validation error on a field the form does not have.
    const generationError = (http.errors as Record<string, string | undefined>)
        .generation;

    function generate(event?: FormEvent) {
        event?.preventDefault();

        if (!roomSize) {
            return;
        }

        http.transform((data) => ({
            ...data,
            room: roomSize,
            pieces: pieces.map((piece) => ({
                product_id: piece.productId,
                x: piece.x,
                z: piece.z,
                rotation: piece.rotation,
                scale_x: piece.scaleX,
                scale_z: piece.scaleZ,
            })),
        }));
        http.post(designSuggestions(projectId).url, {
            onSuccess: (response) => setSuggestions(response),
        }).catch(() => {
            // Validation and AI errors are shown from http.errors.
        });
    }

    return (
        <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
            <DialogContent className="max-h-[92svh] gap-0 overflow-y-auto rounded-[8px] border-hairline bg-canvas p-0 text-espresso sm:max-w-6xl">
                <div className="grid gap-6 p-6 lg:p-8">
                    <div className="grid gap-2">
                        <p className="flex items-center gap-2 font-mono text-[11px] tracking-[0.16em] text-umber uppercase">
                            <Sparkles
                                className="size-3.5 text-brand"
                                aria-hidden="true"
                            />
                            AI design assistant
                        </p>
                        <DialogTitle
                            className={cn(display, 'text-3xl leading-tight')}
                        >
                            {suggestions
                                ? 'Pick a design'
                                : 'Design this room for me'}
                        </DialogTitle>
                        <DialogDescription className="max-w-2xl text-umber">
                            {suggestions
                                ? 'Each option only uses real furniture from the marketplace. Prices come from the listings; the total is an early estimate.'
                                : 'Tell the AI what you like. It suggests a few layouts from real marketplace furniture, keeps what is already in the room, and stays near your budget.'}
                        </DialogDescription>
                    </div>

                    {generationError && (
                        <div
                            role="alert"
                            className="flex gap-3 rounded-[6px] border border-brand/30 bg-brand/[0.06] p-4 text-sm"
                        >
                            <TriangleAlert
                                className="mt-0.5 size-4 shrink-0 text-brand"
                                aria-hidden="true"
                            />
                            <p>{generationError}</p>
                        </div>
                    )}

                    {suggestions ? (
                        <Results
                            suggestions={suggestions}
                            regenerating={http.processing}
                            onBack={() => setSuggestions(null)}
                            onRegenerate={() => generate()}
                            onApply={(option) => {
                                onApply(option.items);
                                onClose();
                            }}
                        />
                    ) : (
                        <form
                            onSubmit={generate}
                            noValidate
                            className="grid gap-6"
                        >
                            <ChoiceGroup
                                label="Style"
                                hint="Pick one"
                                choices={choices.styles}
                                selected={
                                    http.data.style ? [http.data.style] : []
                                }
                                onToggle={(value) =>
                                    http.setData(
                                        'style',
                                        http.data.style === value ? '' : value,
                                    )
                                }
                                error={http.errors.style}
                            />
                            <ChoiceGroup
                                label="Colours"
                                hint={`Up to ${MAX_COLOURS}`}
                                choices={choices.colours}
                                selected={http.data.colours}
                                onToggle={(value) =>
                                    http.setData(
                                        'colours',
                                        toggle(
                                            http.data.colours,
                                            value,
                                            MAX_COLOURS,
                                        ),
                                    )
                                }
                                error={http.errors.colours}
                            />
                            <ChoiceGroup
                                label="Furniture condition"
                                hint="Pick one"
                                choices={conditionOptions}
                                selected={[http.data.condition]}
                                onToggle={(value) =>
                                    http.setData(
                                        'condition',
                                        value as Preferences['condition'],
                                    )
                                }
                                error={http.errors.condition}
                            />
                            <ProductPicker
                                products={products.filter(
                                    (product) =>
                                        http.data.condition === 'any' ||
                                        product.condition ===
                                            http.data.condition ||
                                        http.data.required_products.includes(
                                            product.id,
                                        ),
                                )}
                                selected={http.data.required_products}
                                onToggle={(id) =>
                                    http.setData(
                                        'required_products',
                                        toggle(
                                            http.data.required_products,
                                            id,
                                            MAX_PICKED_PRODUCTS,
                                        ),
                                    )
                                }
                                error={
                                    http.errors.required_products ??
                                    Object.entries(http.errors).find(([key]) =>
                                        key.startsWith('required_products.'),
                                    )?.[1]
                                }
                            />
                            <ChoiceGroup
                                label="Anything else?"
                                hint="Optional"
                                choices={choices.needs}
                                selected={http.data.needs}
                                onToggle={(value) =>
                                    http.setData(
                                        'needs',
                                        toggle(http.data.needs, value),
                                    )
                                }
                                error={http.errors.needs}
                            />
                            <div className="flex flex-wrap items-center gap-4">
                                <SiteButton
                                    type="submit"
                                    scale="lg"
                                    isLoading={http.processing}
                                    loadingLabel="Designing…"
                                    disabled={!roomSize}
                                >
                                    <Sparkles
                                        className="size-5"
                                        aria-hidden="true"
                                    />
                                    Suggest designs
                                </SiteButton>
                                <p className="text-sm text-umber">
                                    {http.processing
                                        ? 'This can take up to a minute.'
                                        : 'Furniture already in the room stays where it is.'}
                                </p>
                            </div>
                        </form>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}

function Results({
    suggestions,
    regenerating,
    onBack,
    onRegenerate,
    onApply,
}: {
    suggestions: Suggestions;
    regenerating: boolean;
    onBack: () => void;
    onRegenerate: () => void;
    onApply: (option: DesignOption) => void;
}) {
    return (
        <div className="grid gap-6">
            {suggestions.missing_information.length > 0 && (
                <div className="flex gap-3 rounded-[6px] border border-hairline bg-paper p-4 text-sm">
                    <Info
                        className="mt-0.5 size-4 shrink-0 text-umber"
                        aria-hidden="true"
                    />
                    <div className="grid gap-1">
                        <p className="font-medium">Worth knowing</p>
                        <ul className="grid gap-1 text-umber">
                            {suggestions.missing_information.map((line) => (
                                <li key={line}>{line}</li>
                            ))}
                        </ul>
                    </div>
                </div>
            )}

            {suggestions.options.length === 0 ? (
                <p className="text-umber">
                    The AI did not return a usable design. Try again or change
                    your preferences.
                </p>
            ) : (
                <ul className="grid gap-4 lg:grid-cols-3">
                    {suggestions.options.map((option, index) => (
                        <li key={index}>
                            <OptionCard
                                option={option}
                                onApply={() => onApply(option)}
                            />
                        </li>
                    ))}
                </ul>
            )}

            <div className="flex flex-wrap gap-3">
                <SiteButton variant="quiet" onClick={onBack}>
                    <ArrowLeft className="size-4" aria-hidden="true" />
                    Change preferences
                </SiteButton>
                <SiteButton
                    variant="outline"
                    onClick={onRegenerate}
                    isLoading={regenerating}
                    loadingLabel="Designing…"
                >
                    <RefreshCw className="size-4" aria-hidden="true" />
                    Suggest again
                </SiteButton>
            </div>
        </div>
    );
}

function OptionCard({
    option,
    onApply,
}: {
    option: DesignOption;
    onApply: () => void;
}) {
    const { cost } = option;

    return (
        <article className="grid h-full content-start gap-4 rounded-[6px] border border-hairline bg-paper p-5">
            <div className="grid gap-1.5">
                <h3 className={cn(display, 'text-2xl leading-tight')}>
                    {option.title}
                </h3>
                {option.concept && (
                    <p className="text-sm leading-relaxed text-umber">
                        {option.concept}
                    </p>
                )}
            </div>

            <dl className="grid grid-cols-2 gap-3 rounded-[4px] bg-canvas p-3 text-sm">
                <div>
                    <dt className="text-umber">Estimated total</dt>
                    <dd className="font-medium tabular-nums">
                        {formatMoney(cost.total)}
                    </dd>
                </div>
                <div>
                    <dt className="text-umber">
                        {cost.remaining === null
                            ? 'Budget'
                            : cost.is_over_budget
                              ? 'Over budget by'
                              : 'Left in budget'}
                    </dt>
                    <dd
                        className={cn(
                            'font-medium tabular-nums',
                            cost.is_over_budget && 'text-warning',
                        )}
                    >
                        {cost.remaining === null
                            ? 'Not set'
                            : formatMoney(Math.abs(cost.remaining))}
                    </dd>
                </div>
                {cost.existing_items > 0 && (
                    <p className="col-span-2 text-xs text-umber">
                        Includes {formatMoney(cost.existing_items)} for
                        furniture already in the room.
                    </p>
                )}
            </dl>

            {option.items.length > 0 ? (
                <ul className="grid gap-2.5 text-sm">
                    {option.items.map((item, index) => (
                        <li key={index} className="grid gap-0.5">
                            <div className="flex justify-between gap-3">
                                <span className="font-medium">
                                    {item.name}
                                    {item.condition === 'second_hand' && (
                                        <span className="ml-1.5 text-xs font-normal text-umber">
                                            Second-hand
                                        </span>
                                    )}
                                </span>
                                <span className="shrink-0 tabular-nums">
                                    {formatMoney(item.price)}
                                </span>
                            </div>
                            {item.reason && (
                                <p className="text-xs text-umber">
                                    {item.reason}
                                </p>
                            )}
                        </li>
                    ))}
                </ul>
            ) : (
                <p className="text-sm text-umber">
                    No new furniture in this option.
                </p>
            )}

            {option.zones.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                    {option.zones.map((zone) => (
                        <span
                            key={zone}
                            className="rounded-[4px] border border-hairline px-2 py-0.5 text-xs text-umber"
                        >
                            {zone}
                        </span>
                    ))}
                </div>
            )}

            {option.tips.length > 0 && (
                <ul className="grid gap-1 text-xs text-umber">
                    {option.tips.map((tip) => (
                        <li key={tip}>• {tip}</li>
                    ))}
                </ul>
            )}

            {option.warnings.length > 0 && (
                <ul className="grid gap-1 rounded-[4px] bg-warning/10 p-3 text-xs text-espresso">
                    {option.warnings.map((warning) => (
                        <li key={warning} className="flex gap-1.5">
                            <TriangleAlert
                                className="mt-0.5 size-3 shrink-0 text-warning"
                                aria-hidden="true"
                            />
                            {warning}
                        </li>
                    ))}
                </ul>
            )}

            <SiteButton
                className="mt-auto"
                onClick={onApply}
                disabled={option.items.length === 0}
            >
                <Check className="size-4" aria-hidden="true" />
                Apply this design
            </SiteButton>
        </article>
    );
}

/** Add or remove a value; when the list is full, adding does nothing. */
function toggle<T>(values: T[], value: T, max = Infinity): T[] {
    if (values.includes(value)) {
        return values.filter((current) => current !== value);
    }

    return values.length >= max ? values : [...values, value];
}

/** A row of toggle chips: one question with fixed answers. */
function ChoiceGroup({
    label,
    hint,
    choices,
    selected,
    onToggle,
    error,
}: {
    label: string;
    hint: string;
    choices: Choice[];
    selected: string[];
    onToggle: (value: string) => void;
    error?: string;
}) {
    const id = `ai-${label.toLowerCase().replace(/[^a-z]+/g, '-')}`;

    return (
        <fieldset
            className="grid gap-2.5"
            aria-describedby={error ? `${id}-error` : undefined}
        >
            <legend className="mb-2.5 flex w-full items-baseline justify-between gap-3 text-sm font-medium text-espresso">
                {label}
                <span className="text-xs font-normal text-umber">{hint}</span>
            </legend>
            <div className="flex flex-wrap gap-2">
                {choices.map((choice) => {
                    const isSelected = selected.includes(choice.value);

                    return (
                        <button
                            key={choice.value}
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() => onToggle(choice.value)}
                            className={cn(
                                'inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-sm transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-brand/50 focus-visible:outline-none',
                                isSelected
                                    ? 'bg-espresso text-paper'
                                    : 'bg-paper text-espresso ring-1 ring-hairline ring-inset hover:bg-espresso/[0.06]',
                            )}
                        >
                            {isSelected && (
                                <Check
                                    className="size-3.5"
                                    aria-hidden="true"
                                />
                            )}
                            {choice.label}
                        </button>
                    );
                })}
            </div>
            <FieldError id={`${id}-error`} message={error} />
        </fieldset>
    );
}

/** The marketplace furniture, to tick the pieces every design must include. */
function ProductPicker({
    products,
    selected,
    onToggle,
    error,
}: {
    products: Product[];
    selected: number[];
    onToggle: (id: number) => void;
    error?: string;
}) {
    return (
        <fieldset
            className="grid gap-2.5"
            aria-describedby={error ? 'ai-products-error' : undefined}
        >
            <legend className="mb-2.5 flex w-full items-baseline justify-between gap-3 text-sm font-medium text-espresso">
                Furniture you want in the room
                <span className="text-xs font-normal text-umber">
                    Optional, up to {MAX_PICKED_PRODUCTS}. The AI adds the rest.
                </span>
            </legend>
            {products.length === 0 ? (
                <p className="text-sm text-umber">
                    No furniture matches this condition yet.
                </p>
            ) : (
                <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
                    {products.map((product) => {
                        const isSelected = selected.includes(product.id);

                        return (
                            <li key={product.id} className="min-w-0">
                                <button
                                    type="button"
                                    aria-pressed={isSelected}
                                    onClick={() => onToggle(product.id)}
                                    className="group relative grid w-full min-w-0 gap-1.5 rounded-[6px] text-left focus-visible:ring-2 focus-visible:ring-brand/50 focus-visible:outline-none"
                                >
                                    <ModelThumbnail
                                        url={product.model_url}
                                        size={{
                                            length: product.length_m,
                                            width: product.width_m,
                                            height: product.height_m,
                                        }}
                                        alt=""
                                        className={cn(
                                            'aspect-square rounded-[6px] ring-inset transition-shadow',
                                            isSelected
                                                ? 'ring-2 ring-espresso'
                                                : 'ring-1 ring-hairline group-hover:ring-espresso/25',
                                        )}
                                    />
                                    {isSelected && (
                                        <span className="absolute top-1.5 right-1.5 grid size-6 place-items-center rounded-full bg-espresso text-paper">
                                            <Check
                                                className="size-3.5"
                                                aria-hidden="true"
                                            />
                                        </span>
                                    )}
                                    <span className="grid min-w-0 gap-0.5 px-0.5">
                                        <span className="text-[13px] leading-snug font-medium break-words text-espresso">
                                            {product.name}
                                        </span>
                                        <span className="text-xs text-umber tabular-nums">
                                            {product.category_label} ·{' '}
                                            {formatMoney(product.price)}
                                            {product.is_second_hand &&
                                                ' · Second-hand'}
                                        </span>
                                    </span>
                                </button>
                            </li>
                        );
                    })}
                </ul>
            )}
            <FieldError id="ai-products-error" message={error} />
        </fieldset>
    );
}
