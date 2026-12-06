import { CircleCheck, ImageIcon, RefreshCw, Sparkles, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import FileDrop from '@/components/provider/file-drop';
import {
    PhotoDetailsCard,
    usePhotoDetails,
} from '@/components/provider/photo-details';
import type { PhotoDetails } from '@/components/provider/photo-details';
import { SiteButton } from '@/components/site/site-button';
import { readMessage, xsrfToken } from '@/lib/json-request';
import { cn } from '@/lib/utils';
import { show, store } from '@/routes/provider/model-generations';
import type { Option } from '@/types';

/** How often to ask Modly how the job is going. */
const POLL_MS = 3000;

type Phase =
    | { name: 'idle' }
    | { name: 'starting' }
    | { name: 'running'; job: string; progress: number; step: string | null }
    | { name: 'downloading' }
    | { name: 'done' }
    | { name: 'failed'; message: string };

type JobStatus = {
    status: string;
    progress: number;
    step: string | null;
    error: string | null;
    model_url: string | null;
};

type Props = {
    disabled?: boolean;
    /** The finished model as a .glb file, and the photo it was made from. */
    onModel: (model: File, photo: File) => void;
    categories: Option[];
    /** Gemini's drafted listing, once the provider chooses to use it. */
    onDetails: (details: PhotoDetails, photo: File) => void;
};

/**
 * Turn one photo of the piece into its 3D model with Modly, while Gemini
 * reads the same photo to draft the listing. Generation runs on the Modly
 * server for a few minutes; this shows its progress and hands the finished
 * .glb to the form as if it had been uploaded.
 */
export default function ModelFromPhoto({
    disabled = false,
    onModel,
    categories,
    onDetails,
}: Props) {
    const photoDetails = usePhotoDetails();
    const [photo, setPhoto] = useState<File | null>(null);
    const [phase, setPhase] = useState<Phase>({ name: 'idle' });
    const timer = useRef<number | undefined>(undefined);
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
            window.clearTimeout(timer.current);
        };
    }, []);

    const isWorking = ['starting', 'running', 'downloading'].includes(
        phase.name,
    );

    async function poll(job: string, source: File) {
        if (!isMounted.current) {
            return;
        }

        let status: JobStatus;

        try {
            const response = await fetch(show(job).url, {
                headers: { Accept: 'application/json' },
            });

            if (!response.ok) {
                throw new Error(
                    await readMessage(response, 'This generation was lost.'),
                );
            }

            status = await response.json();
        } catch (error) {
            setPhase({
                name: 'failed',
                message:
                    error instanceof Error
                        ? error.message
                        : 'Could not reach the server.',
            });

            return;
        }

        if (status.status === 'done' && status.model_url) {
            await download(status.model_url, source);

            return;
        }

        if (['error', 'cancelled'].includes(status.status)) {
            setPhase({
                name: 'failed',
                message: status.error ?? 'Modly stopped the generation.',
            });

            return;
        }

        setPhase({
            name: 'running',
            job,
            progress: status.progress,
            step:
                status.status === 'unreachable'
                    ? 'Waiting for Modly to answer…'
                    : status.step,
        });
        timer.current = window.setTimeout(() => poll(job, source), POLL_MS);
    }

    async function download(url: string, source: File) {
        setPhase({ name: 'downloading' });

        try {
            const response = await fetch(url);

            if (!response.ok) {
                throw new Error(
                    await readMessage(
                        response,
                        'The 3D model could not be downloaded.',
                    ),
                );
            }

            const blob = await response.blob();
            const base = source.name.replace(/\.[^.]+$/, '') || 'product';
            const model = new File([blob], `${base}-modly.glb`, {
                type: 'model/gltf-binary',
            });

            if (isMounted.current) {
                setPhase({ name: 'done' });
                onModel(model, source);
            }
        } catch (error) {
            setPhase({
                name: 'failed',
                message:
                    error instanceof Error
                        ? error.message
                        : 'The 3D model could not be downloaded.',
            });
        }
    }

    async function generate() {
        if (!photo) {
            return;
        }

        setPhase({ name: 'starting' });

        if (!['ready', 'applied'].includes(photoDetails.reading.name)) {
            void photoDetails.read(photo);
        }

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
                        'Modly could not start the generation.',
                    ),
                );
            }

            const { job_id: job } = (await response.json()) as {
                job_id: string;
            };
            setPhase({ name: 'running', job, progress: 0, step: null });
            timer.current = window.setTimeout(() => poll(job, photo), POLL_MS);
        } catch (error) {
            setPhase({
                name: 'failed',
                message:
                    error instanceof Error
                        ? error.message
                        : 'Modly could not start the generation.',
            });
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
        photoDetails.reset();
    }

    function applyDetails() {
        if (photoDetails.reading.name !== 'ready' || !photo) {
            return;
        }

        onDetails(photoDetails.reading.details, photo);
        photoDetails.setReading({
            name: 'applied',
            details: photoDetails.reading.details,
        });
    }

    const progress =
        phase.name === 'running'
            ? phase.progress
            : phase.name === 'downloading' || phase.name === 'done'
              ? 100
              : 0;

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
                                alt="The photo Modly will use"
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
                            <p className="text-xs text-umber">
                                {phase.name === 'done'
                                    ? 'Model made from this photo.'
                                    : isWorking
                                      ? 'Modly is building the model. Keep this page open.'
                                      : 'Ready to turn into a 3D model.'}
                            </p>
                        </div>
                        {!isWorking && (
                            <button
                                type="button"
                                onClick={() => {
                                    setPhoto(null);
                                    setPhase({ name: 'idle' });
                                    photoDetails.reset();
                                }}
                                aria-label="Choose a different photo"
                                className="grid size-9 shrink-0 place-items-center rounded-[6px] text-umber hover:bg-espresso/[0.06] hover:text-espresso"
                            >
                                <X className="size-4" aria-hidden="true" />
                            </button>
                        )}
                    </div>

                    {(isWorking || phase.name === 'done') && (
                        <div className="grid gap-2" aria-live="polite">
                            <div className="flex items-baseline justify-between gap-3 text-xs text-umber tabular-nums">
                                <span className="truncate">
                                    {phase.name === 'starting'
                                        ? 'Sending the photo to Modly…'
                                        : phase.name === 'downloading'
                                          ? 'Downloading the model…'
                                          : phase.name === 'done'
                                            ? 'Done. Check the preview and its real size.'
                                            : (phase.name === 'running' &&
                                                  phase.step) ||
                                              'Building the 3D model…'}
                                </span>
                                <span>{progress}%</span>
                            </div>
                            <div
                                role="progressbar"
                                aria-label="3D model generation"
                                aria-valuemin={0}
                                aria-valuemax={100}
                                aria-valuenow={progress}
                                className="h-1.5 overflow-hidden rounded-full bg-sand"
                            >
                                <div
                                    className={cn(
                                        'h-full rounded-full bg-brand transition-[width] duration-700',
                                        phase.name === 'starting' &&
                                            'w-1/12 animate-pulse',
                                    )}
                                    style={
                                        phase.name === 'starting'
                                            ? undefined
                                            : { width: `${progress}%` }
                                    }
                                />
                            </div>
                            <p className="text-xs text-umber/80">
                                This usually takes a few minutes. You can keep
                                filling in the details meanwhile.
                            </p>
                        </div>
                    )}

                    {phase.name === 'idle' && (
                        <p className="text-xs text-umber">
                            Modly builds the 3D shape. Gemini reads the same
                            photo and drafts the name, type, description and
                            size for you.
                        </p>
                    )}

                    {phase.name === 'done' ? (
                        <p className="flex items-center gap-2 text-sm text-brand-strong">
                            <CircleCheck
                                className="size-4 shrink-0"
                                aria-hidden="true"
                            />
                            The model is in place above. Set its real size in
                            step 3.
                        </p>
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

            <PhotoDetailsCard
                reading={photoDetails.reading}
                categories={categories}
                onApply={applyDetails}
                onRetry={() => photo && photoDetails.read(photo)}
            />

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
