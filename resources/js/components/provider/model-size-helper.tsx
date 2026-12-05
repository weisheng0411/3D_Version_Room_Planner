import { CheckCircle2, Ruler, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { SiteButton } from '@/components/site/site-button';
import { SelectField, TextField } from '@/components/site/site-field';
import type { Dimensions } from '@/lib/three/fit-model';
import { measureModel, scaleToMeasurement } from '@/lib/three/model-size';
import type { ModelSize } from '@/lib/three/model-size';
import { cn } from '@/lib/utils';

type Props = {
    /** The model being listed: a saved URL or a blob: URL for a new file. */
    modelUrl: string;
    /** The size currently typed into the form, when complete. */
    statedSize?: Dimensions;
    onApply: (size: Dimensions) => void;
};

const SIDES = [
    { value: 'length', label: 'Length' },
    { value: 'width', label: 'Width' },
    { value: 'height', label: 'Height' },
] satisfies Array<{ value: keyof Dimensions; label: string }>;

const metres = (size: Dimensions) =>
    `${size.length.toFixed(2)} × ${size.width.toFixed(2)} × ${size.height.toFixed(2)} m`;

const rounded = (size: Dimensions): Dimensions => ({
    length: Math.round(size.length * 100) / 100,
    width: Math.round(size.width * 100) / 100,
    height: Math.round(size.height * 100) / 100,
});

const matches = (a: Dimensions, b: Dimensions) =>
    (['length', 'width', 'height'] as const).every(
        (side) => Math.abs(a[side] - b[side]) < 0.015,
    );

/**
 * Reads the real size straight from the uploaded 3D model and fills the size
 * fields in one click. Models scaled to 1 m (as AI generators make them) keep
 * their shape: one real measurement scales the other two to match.
 */
export default function ModelSizeHelper({
    modelUrl,
    statedSize,
    onApply,
}: Props) {
    const [measured, setMeasured] = useState<{
        for: string;
        result: ModelSize | null;
    } | null>(null);
    const [side, setSide] = useState<keyof Dimensions>('length');
    const [known, setKnown] = useState('');

    useEffect(() => {
        let isCurrent = true;

        measureModel(modelUrl)
            .then((result) => {
                if (isCurrent) {
                    setMeasured({ for: modelUrl, result });
                }
            })
            .catch(() => {
                if (isCurrent) {
                    setMeasured({ for: modelUrl, result: null });
                }
            });

        return () => {
            isCurrent = false;
        };
    }, [modelUrl]);

    const current = measured?.for === modelUrl ? measured : null;

    if (current && current.result === null) {
        return null;
    }

    const model = current?.result ?? null;
    const knownMetres = Number(known);
    const scaled =
        model && known !== '' && Number.isFinite(knownMetres) && knownMetres > 0
            ? rounded(scaleToMeasurement(model.size, side, knownMetres))
            : null;
    const alreadyMatches =
        model && statedSize ? matches(rounded(model.size), statedSize) : false;

    function applyScaled() {
        if (scaled) {
            onApply(scaled);
            setKnown('');
        }
    }

    return (
        <section
            aria-labelledby="model-size-heading"
            aria-busy={!model}
            className="grid gap-4 rounded-[6px] bg-paper p-4 ring-1 ring-hairline"
        >
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h3
                    id="model-size-heading"
                    className="flex items-center gap-2 text-sm font-medium text-espresso"
                >
                    <Ruler className="size-4 shrink-0" aria-hidden="true" />
                    Measured from your 3D model
                </h3>
                <span
                    className={cn(
                        'font-mono text-xs text-umber tabular-nums',
                        !model && 'animate-pulse motion-reduce:animate-none',
                    )}
                >
                    {model ? metres(model.size) : 'Measuring…'}
                </span>
            </div>

            {model?.convertedFrom && (
                <p className="text-xs text-umber">
                    Authored in{' '}
                    {model.convertedFrom === 'cm'
                        ? 'centimetres'
                        : 'millimetres'}
                    , converted to metres.
                </p>
            )}

            {model?.looksNormalised && (
                <p className="flex items-start gap-2 rounded-[6px] bg-brand/[0.07] px-3 py-2.5 text-sm text-brand-strong ring-1 ring-brand/20">
                    <Sparkles
                        className="mt-0.5 size-4 shrink-0"
                        aria-hidden="true"
                    />
                    Its longest side is exactly 1 m, which is how AI tools like
                    Modly scale their models. The shape is right; enter one real
                    measurement below and the other two follow.
                </p>
            )}

            {model && alreadyMatches && !model.looksNormalised && (
                <p className="flex items-center gap-2 text-sm text-espresso">
                    <CheckCircle2
                        className="size-4 shrink-0 text-brand"
                        aria-hidden="true"
                    />
                    The real size above matches the model.
                </p>
            )}

            {model && !model.looksNormalised && !alreadyMatches && (
                <SiteButton
                    type="button"
                    variant="outline"
                    onClick={() => onApply(rounded(model.size))}
                    className="w-full"
                    data-test="use-measured-size"
                >
                    <Ruler className="size-4" aria-hidden="true" />
                    Use measured size
                </SiteButton>
            )}

            {model && (
                <div className="grid gap-3 border-t border-hairline pt-4">
                    <p className="text-xs text-umber">
                        {model.looksNormalised
                            ? 'Know one real measurement? We keep the model’s proportions.'
                            : 'Or scale it from one real measurement, keeping its proportions.'}
                    </p>
                    <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-end gap-3">
                        <SelectField
                            id="known_side"
                            label="Side"
                            value={side}
                            onChange={(event) =>
                                setSide(event.target.value as keyof Dimensions)
                            }
                            options={SIDES}
                        />
                        <TextField
                            id="known_metres"
                            label="Real metres"
                            type="number"
                            inputMode="decimal"
                            min={0.05}
                            step="0.01"
                            value={known}
                            onChange={(event) => setKnown(event.target.value)}
                            onKeyDown={(event) => {
                                if (event.key === 'Enter') {
                                    event.preventDefault();
                                    applyScaled();
                                }
                            }}
                            placeholder="2.10"
                        />
                        <SiteButton
                            type="button"
                            variant={
                                model.looksNormalised ? 'primary' : 'outline'
                            }
                            onClick={applyScaled}
                            disabled={!scaled}
                            data-test="scale-to-measurement"
                        >
                            Fill size
                        </SiteButton>
                    </div>
                    <p
                        aria-live="polite"
                        className="min-h-4 font-mono text-xs text-umber tabular-nums"
                    >
                        {scaled ? `Fills ${metres(scaled)}` : ''}
                    </p>
                </div>
            )}
        </section>
    );
}
