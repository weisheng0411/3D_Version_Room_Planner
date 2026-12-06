import { CircleCheck, RefreshCw, Wand2 } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { SiteButton } from '@/components/site/site-button';
import { readMessage, xsrfToken } from '@/lib/json-request';
import { store } from '@/routes/provider/product-photo-analyses';
import type { Option } from '@/types';

/** The listing Gemini drafted from a product photo. */
export type PhotoDetails = {
    name: string;
    category: string;
    description: string;
    length_m: number;
    width_m: number;
    height_m: number;
};

type Reading =
    | { name: 'idle' }
    | { name: 'reading' }
    | { name: 'ready'; details: PhotoDetails }
    | { name: 'applied'; details: PhotoDetails }
    | { name: 'failed'; message: string };

/**
 * Ask Gemini to read a product photo and draft its listing. The answer is
 * only offered: the provider applies it to the form with one click.
 */
export function usePhotoDetails() {
    const [reading, setReading] = useState<Reading>({ name: 'idle' });
    const isMounted = useRef(true);

    useEffect(() => {
        isMounted.current = true;

        return () => {
            isMounted.current = false;
        };
    }, []);

    const read = useCallback(async (photo: File) => {
        setReading({ name: 'reading' });
        const body = new FormData();
        body.append('image', photo);

        try {
            const response = await fetch(store().url, {
                method: 'POST',
                body,
                headers: {
                    Accept: 'application/json',
                    'X-XSRF-TOKEN': xsrfToken(),
                },
            });

            if (!response.ok) {
                throw new Error(
                    await readMessage(
                        response,
                        'The AI could not read this photo.',
                    ),
                );
            }

            const { details } = (await response.json()) as {
                details: PhotoDetails;
            };

            if (isMounted.current) {
                setReading({ name: 'ready', details });
            }
        } catch (error) {
            if (isMounted.current) {
                setReading({
                    name: 'failed',
                    message:
                        error instanceof Error
                            ? error.message
                            : 'The AI could not read this photo.',
                });
            }
        }
    }, []);

    const reset = useCallback(() => setReading({ name: 'idle' }), []);

    return { reading, setReading, read, reset };
}

const metres = (value: number) => value.toFixed(2);

type CardProps = {
    reading: Reading;
    categories: Option[];
    onApply: () => void;
    onRetry: () => void;
};

/**
 * What Gemini saw in the photo, laid out like the form it fills in, with
 * one button to use it.
 */
export function PhotoDetailsCard({
    reading,
    categories,
    onApply,
    onRetry,
}: CardProps) {
    if (reading.name === 'idle') {
        return null;
    }

    if (reading.name === 'reading') {
        return (
            <div
                className="flex items-center gap-3 rounded-[6px] border border-dashed border-hairline px-4 py-3 text-sm text-umber"
                aria-live="polite"
                data-test="photo-details-reading"
            >
                <Wand2
                    className="size-4 shrink-0 animate-pulse text-brand"
                    aria-hidden="true"
                />
                Gemini is reading the photo to draft the details…
            </div>
        );
    }

    if (reading.name === 'failed') {
        return (
            <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] bg-warning/10 px-4 py-3 text-sm text-warning"
            >
                <span className="min-w-0">
                    Details not drafted: {reading.message}
                </span>
                <button
                    type="button"
                    onClick={onRetry}
                    className="inline-flex items-center gap-1.5 font-medium underline-offset-4 hover:underline"
                >
                    <RefreshCw className="size-3.5" aria-hidden="true" />
                    Read again
                </button>
            </div>
        );
    }

    const { details } = reading;
    const category =
        categories.find((option) => option.value === details.category)?.label ??
        details.category;
    const isApplied = reading.name === 'applied';

    return (
        <div
            className="grid gap-4 rounded-[6px] border border-brand/30 bg-brand/[0.04] p-4"
            aria-live="polite"
            data-test="photo-details"
        >
            <div className="flex items-center justify-between gap-3">
                <p className="flex items-center gap-2 font-mono text-[11px] tracking-[0.16em] text-brand-strong uppercase">
                    <Wand2 className="size-3.5" aria-hidden="true" />
                    Gemini drafted the details
                </p>
            </div>
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
                <dt className="text-umber">Name</dt>
                <dd className="truncate font-medium text-espresso">
                    {details.name || '—'}
                </dd>
                <dt className="text-umber">Type</dt>
                <dd className="text-espresso">{category}</dd>
                <dt className="text-umber">Size</dt>
                <dd className="text-espresso tabular-nums">
                    {metres(details.length_m)} × {metres(details.width_m)} ×{' '}
                    {metres(details.height_m)} m
                </dd>
                <dt className="text-umber">About</dt>
                <dd className="line-clamp-3 text-espresso">
                    {details.description || '—'}
                </dd>
            </dl>
            {isApplied ? (
                <p className="flex items-center gap-2 text-sm text-brand-strong">
                    <CircleCheck
                        className="size-4 shrink-0"
                        aria-hidden="true"
                    />
                    Filled in. Check them in steps 1 and 3; the size is an
                    estimate.
                </p>
            ) : (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    <SiteButton
                        type="button"
                        variant="dark"
                        onClick={onApply}
                        data-test="apply-photo-details"
                    >
                        Use these details
                    </SiteButton>
                    <p className="text-xs text-umber">
                        Fills in name, type, description and size. You can
                        change anything after.
                    </p>
                </div>
            )}
        </div>
    );
}
