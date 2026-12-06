import { CircleCheck, ImageIcon, RefreshCw, Sparkles, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import FileDrop from '@/components/provider/file-drop';
import { SiteButton } from '@/components/site/site-button';
import { readMessage, xsrfToken } from '@/lib/json-request';
import { furnitureGlb } from '@/lib/three/furniture-from-parts';
import type { FurniturePart } from '@/lib/three/furniture-from-parts';
import { store } from '@/routes/provider/product-photo-analyses';

type Phase =
    | { name: 'idle' }
    | { name: 'reading' }
    | { name: 'building' }
    | { name: 'done'; parts: number }
    | { name: 'failed'; message: string };

type Props = {
    disabled?: boolean;
    /** The finished model as a .glb file, and the photo it was made from. */
    onModel: (model: File, photo: File) => void;
};

/**
 * Turn one photo of the piece into a simple 3D model with Gemini, the same
 * way a customer's room is built from a photo: the AI reads the piece as
 * boxes and cylinders, and they are built into a .glb here, handed to the
 * form as if it had been uploaded.
 */
export default function ModelFromPhoto({ disabled = false, onModel }: Props) {
    const [photo, setPhoto] = useState<File | null>(null);
    const [phase, setPhase] = useState<Phase>({ name: 'idle' });
    const isMounted = useRef(true);

    const photoUrl = useMemo(
        () => (photo ? URL.createObjectURL(photo) : null),
        [photo],
    );

    useEffect(
        () => () => {
            if (photoUrl) {
                URL.revokeObjectURL(photoUrl);
            }
        },
        [photoUrl],
    );

    useEffect(() => {
        isMounted.current = true;

        return () => {
            isMounted.current = false;
        };
    }, []);

    const isWorking = phase.name === 'reading' || phase.name === 'building';

    async function generate() {
        if (!photo) {
            return;
        }

        setPhase({ name: 'reading' });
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

            const { parts } = (await response.json()) as {
                parts: FurniturePart[];
            };

            if (!isMounted.current) {
                return;
            }

            setPhase({ name: 'building' });
            const base = photo.name.replace(/\.[^.]+$/, '') || 'product';
            const model = await furnitureGlb(parts, `${base}-3d.glb`);

            if (isMounted.current) {
                setPhase({ name: 'done', parts: parts.length });
                onModel(model, photo);
            }
        } catch (error) {
            if (isMounted.current) {
                setPhase({
                    name: 'failed',
                    message:
                        error instanceof Error
                            ? error.message
                            : 'The AI could not read this photo.',
                });
            }
        }
    }

    function choosePhoto(files: File[]) {
        const file = files[0];

        if (!file) {
            return;
        }

        if (!file.type.startsWith('image/')) {
            setPhase({
                name: 'failed',
                message: 'Choose a JPEG, PNG or WebP photo.',
            });

            return;
        }

        setPhoto(file);
        setPhase({ name: 'idle' });
    }

    return (
        <div className="grid gap-4" data-test="model-from-photo">
            {!photo ? (
                <FileDrop
                    label="Drop a photo of the piece, or browse"
                    hint="JPEG, PNG or WebP · up to 10 MB · one piece on a plain background works best"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={disabled}
                    onFiles={choosePhoto}
                />
            ) : (
                <div className="grid gap-4 rounded-[6px] border border-hairline bg-paper p-4">
                    <div className="flex items-center gap-4">
                        {photoUrl ? (
                            <img
                                src={photoUrl}
                                alt="The photo the AI will use"
                                className="size-20 shrink-0 rounded-[6px] object-cover ring-1 ring-hairline"
                            />
                        ) : (
                            <span className="grid size-20 place-items-center rounded-[6px] bg-sand">
                                <ImageIcon
                                    className="size-6 text-umber"
                                    aria-hidden="true"
                                />
                            </span>
                        )}
                        <div className="grid min-w-0 flex-1 gap-1">
                            <p className="truncate text-sm font-medium text-espresso">
                                {photo.name}
                            </p>
                            <p
                                className="text-xs text-umber"
                                aria-live="polite"
                            >
                                {phase.name === 'done'
                                    ? `3D model made from this photo, in ${phase.parts} parts.`
                                    : phase.name === 'reading'
                                      ? 'Gemini is reading the shape of the piece…'
                                      : phase.name === 'building'
                                        ? 'Building the 3D model…'
                                        : 'Ready to turn into a 3D model.'}
                            </p>
                        </div>
                        {!isWorking && (
                            <button
                                type="button"
                                onClick={() => {
                                    setPhoto(null);
                                    setPhase({ name: 'idle' });
                                }}
                                aria-label="Choose a different photo"
                                className="grid size-9 shrink-0 place-items-center rounded-[6px] text-umber hover:bg-espresso/[0.06] hover:text-espresso"
                            >
                                <X className="size-4" aria-hidden="true" />
                            </button>
                        )}
                    </div>

                    {isWorking && (
                        <div
                            role="progressbar"
                            aria-label="Making the 3D model"
                            className="h-1.5 overflow-hidden rounded-full bg-sand"
                        >
                            <div
                                className={
                                    phase.name === 'reading'
                                        ? 'h-full w-1/2 animate-pulse rounded-full bg-brand'
                                        : 'h-full w-11/12 rounded-full bg-brand transition-[width] duration-500'
                                }
                            />
                        </div>
                    )}

                    {phase.name === 'done' ? (
                        <div className="grid gap-3">
                            <p className="flex items-center gap-2 text-sm text-brand-strong">
                                <CircleCheck
                                    className="size-4 shrink-0"
                                    aria-hidden="true"
                                />
                                The model is in place above. Type its real size
                                in step 3.
                            </p>
                            <button
                                type="button"
                                onClick={generate}
                                disabled={disabled}
                                className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-umber underline-offset-4 hover:text-espresso hover:underline"
                            >
                                <RefreshCw
                                    className="size-3.5"
                                    aria-hidden="true"
                                />
                                Not quite right? Make it again
                            </button>
                        </div>
                    ) : (
                        !isWorking && (
                            <SiteButton
                                type="button"
                                onClick={generate}
                                disabled={disabled}
                                className="w-fit"
                                data-test="generate-model-button"
                            >
                                {phase.name === 'failed' ? (
                                    <RefreshCw
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                ) : (
                                    <Sparkles
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                )}
                                {phase.name === 'failed'
                                    ? 'Try again'
                                    : 'Make the 3D model'}
                            </SiteButton>
                        )
                    )}
                </div>
            )}

            {phase.name === 'failed' && (
                <p
                    role="alert"
                    className="rounded-[6px] bg-warning/10 px-4 py-3 text-sm text-warning"
                >
                    {phase.message}
                </p>
            )}
        </div>
    );
}
