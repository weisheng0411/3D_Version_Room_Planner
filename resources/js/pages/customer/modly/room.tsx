import { Head, useForm, usePoll } from '@inertiajs/react';
import { Home, Loader2, Sparkles, TriangleAlert, Upload } from 'lucide-react';
import type { FormEvent } from 'react';
import { useEffect, useState } from 'react';
import { SiteButton } from '@/components/site/site-button';
import { SelectField, TextField } from '@/components/site/site-field';
import { display } from '@/components/site/site-text';
import PageHeader from '@/components/studio/page-header';
import { generate as generateRoom } from '@/routes/customer/modly/room';
import { cn } from '@/lib/utils';

/** A generation Modly is working on; the page polls it until it is done. */
type Job = {
    id: string;
    name: string;
    status: 'pending' | 'running' | 'unreachable' | string;
    progress: number;
    step: string | null;
};

type Props = {
    models: { id: string; name: string }[];
    isModlyOnline: boolean;
    job: Job | null;
};

export default function ModlyGenerateRoom({
    models,
    isModlyOnline,
    job,
}: Props) {
    const hasModels = models.length > 0;
    // When Modly finishes, the poll is redirected to the new project.
    const poll = usePoll(2000, { only: ['job'] }, { autoStart: false });
    const isGenerating = job !== null;

    useEffect(() => {
        if (isGenerating) {
            poll.start();
        } else {
            poll.stop();
        }

        return () => poll.stop();
    }, [isGenerating]);

    const form = useForm({
        name: '',
        budget: '',
        model_id: models[0]?.id ?? '',
        image: null as File | null,
    });
    const [preview, setPreview] = useState<string | null>(null);
    const uploadPercentage = form.progress?.percentage ?? 0;
    const isUploading = form.processing && uploadPercentage < 100;

    function handleImageChange(event: React.ChangeEvent<HTMLInputElement>) {
        const file = event.target.files?.[0];
        if (file) {
            form.setData('image', file);
            setPreview(URL.createObjectURL(file));
        }
    }

    function submit(event: FormEvent) {
        event.preventDefault();
        form.post(generateRoom.url());
    }

    return (
        <>
            <Head title="Generate 3D Room with Modly AI" />
            <div className="grid gap-10">
                <PageHeader
                    eyebrow="AI Generation"
                    title="Generate 3D Room from Photo"
                    description="Upload a 2D photo of your room and Modly AI will create a 3D room model. Free for your own use. Then add furniture from the marketplace."
                    action={
                        <SiteButton
                            variant="outline"
                            onClick={() => {
                                form.reset();
                                setPreview(null);
                            }}
                            disabled={form.processing || isGenerating}
                        >
                            Clear form
                        </SiteButton>
                    }
                />

                {!isModlyOnline && (
                    <div
                        role="alert"
                        className="flex gap-3 rounded-[6px] border border-brand/30 bg-brand/[0.06] p-5 text-sm text-espresso"
                    >
                        <TriangleAlert
                            className="mt-0.5 size-5 shrink-0 text-brand"
                            aria-hidden="true"
                        />
                        <div className="grid gap-1">
                            <p className="font-medium">
                                The Modly AI server isn’t running.
                            </p>
                            <p className="text-umber">
                                Start Modly on this computer (it listens on port
                                8765), then refresh this page to generate a
                                room.
                            </p>
                        </div>
                    </div>
                )}

                {isModlyOnline && !hasModels && (
                    <div
                        role="alert"
                        className="flex gap-3 rounded-[6px] border border-brand/30 bg-brand/[0.06] p-5 text-sm text-espresso"
                    >
                        <TriangleAlert
                            className="mt-0.5 size-5 shrink-0 text-brand"
                            aria-hidden="true"
                        />
                        <div className="grid gap-1">
                            <p className="font-medium">
                                Modly has no 3D model installed yet.
                            </p>
                            <p className="text-umber">
                                Open the Modly app, install a model from its
                                Models page, then refresh this page.
                            </p>
                        </div>
                    </div>
                )}

                <div className="grid gap-8 lg:grid-cols-12">
                    <form
                        onSubmit={submit}
                        noValidate
                        className="grid gap-8 lg:col-span-7"
                    >
                        <section
                            aria-labelledby="photo-heading"
                            className="grid gap-4"
                        >
                            <h2
                                id="photo-heading"
                                className={display}
                                style={{ fontSize: '1.875rem' }}
                            >
                                1. Upload a room photo
                            </h2>
                            <div className="relative aspect-[4/3] overflow-hidden rounded-[6px] border border-hairline bg-paper">
                                {preview ? (
                                    <img
                                        src={preview}
                                        alt="Preview"
                                        className="size-full object-contain p-4"
                                    />
                                ) : (
                                    <label className="cursor-pointer grid size-full place-items-center gap-3 p-6 text-center text-umber">
                                        <Upload
                                            className="size-8"
                                            aria-hidden="true"
                                        />
                                        <span>
                                            Click or drag a room photo here
                                        </span>
                                        <input
                                            type="file"
                                            accept="image/*"
                                            onChange={handleImageChange}
                                            className="sr-only"
                                            disabled={form.processing}
                                        />
                                    </label>
                                )}
                            </div>
                            <p className="text-xs text-umber">
                                JPG, PNG, WebP · up to 10 MB · best results with
                                well-lit room photo
                            </p>
                        </section>

                        <section
                            aria-labelledby="details-heading"
                            className="grid gap-4"
                        >
                            <h2
                                id="details-heading"
                                className={display}
                                style={{ fontSize: '1.875rem' }}
                            >
                                2. Project details
                            </h2>
                            <TextField
                                id="name"
                                label="Project name"
                                value={form.data.name}
                                onChange={(e) =>
                                    form.setData('name', e.target.value)
                                }
                                error={form.errors.name}
                                placeholder="My living room"
                                required
                            />
                            <TextField
                                id="budget"
                                label="Budget (RM)"
                                type="number"
                                inputMode="decimal"
                                min={0}
                                step="0.01"
                                value={form.data.budget}
                                onChange={(e) =>
                                    form.setData('budget', e.target.value)
                                }
                                placeholder="5000"
                                aside={
                                    <span className="text-xs text-umber">
                                        Optional
                                    </span>
                                }
                            />
                            <SelectField
                                id="model_id"
                                label="Modly Model"
                                value={form.data.model_id}
                                onChange={(e) =>
                                    form.setData('model_id', e.target.value)
                                }
                                options={models.map((m) => ({
                                    value: m.id,
                                    label: m.name,
                                }))}
                                placeholder="No models installed"
                                error={form.errors.model_id}
                            />
                        </section>

                        <SiteButton
                            type="submit"
                            scale="lg"
                            className="w-fit"
                            isLoading={form.processing || isGenerating}
                            loadingLabel="Generating…"
                            disabled={
                                isGenerating ||
                                !isModlyOnline ||
                                !hasModels ||
                                !form.data.image ||
                                !form.data.name
                            }
                        >
                            <Sparkles className="size-5" aria-hidden="true" />
                            Generate 3D room
                        </SiteButton>
                    </form>

                    <aside className="grid content-start gap-6 lg:sticky lg:top-24 lg:col-span-5 lg:self-start">
                        <div className="grid content-start gap-4 rounded-[6px] border border-hairline bg-paper p-6">
                            <h3 className="flex items-center gap-2 font-medium text-espresso">
                                <Sparkles
                                    className="size-5 text-brand"
                                    aria-hidden="true"
                                />
                                Generation Progress
                            </h3>

                            {job ? (
                                <JobProgress job={job} />
                            ) : isUploading ? (
                                <div className="grid gap-3">
                                    <div className="flex justify-between text-sm text-umber">
                                        <span>Uploading photo…</span>
                                        <span className="tabular-nums">
                                            {uploadPercentage}%
                                        </span>
                                    </div>
                                    <div className="h-2 overflow-hidden rounded-full bg-sand">
                                        <div
                                            className="h-full rounded-full bg-brand transition-[width] duration-300"
                                            style={{
                                                width: `${uploadPercentage}%`,
                                            }}
                                        />
                                    </div>
                                </div>
                            ) : form.processing ? (
                                <div className="grid justify-items-center gap-3 text-center text-umber">
                                    <Loader2
                                        className="size-8 animate-spin text-brand"
                                        aria-hidden="true"
                                    />
                                    <p>Sending your photo to Modly…</p>
                                </div>
                            ) : preview ? (
                                <div className="grid justify-items-center gap-3 text-center text-umber">
                                    <Home
                                        className="size-12 text-brand"
                                        aria-hidden="true"
                                    />
                                    <p>
                                        {isModlyOnline
                                            ? 'Photo ready. Fill in details and generate.'
                                            : 'Photo ready. Start Modly to generate.'}
                                    </p>
                                </div>
                            ) : (
                                <div className="grid justify-items-center gap-3 text-center text-umber">
                                    <Sparkles
                                        className="size-12"
                                        aria-hidden="true"
                                    />
                                    <p>
                                        Upload a photo to start generating your
                                        3D room.
                                    </p>
                                </div>
                            )}
                        </div>

                        <div className="rounded-[6px] border border-hairline bg-paper p-6 text-sm text-umber">
                            <h4 className="font-medium text-espresso mb-3">
                                How it works
                            </h4>
                            <ul className="grid gap-2">
                                <li>
                                    • Upload a clear photo of your room
                                    (well-lit, showing corners works best)
                                </li>
                                <li>
                                    • Modly AI generates a .glb 3D room model
                                </li>
                                <li>
                                    • Your generated rooms are{' '}
                                    <strong>free</strong> to use
                                </li>
                                <li>
                                    • Add furniture from the marketplace
                                    (provider items cost money)
                                </li>
                                <li>• Save layouts, duplicate, share</li>
                            </ul>
                        </div>
                    </aside>
                </div>
            </div>
        </>
    );
}

function JobProgress({ job }: { job: Job }) {
    const isWaiting = job.status === 'pending';
    const isUnreachable = job.status === 'unreachable';

    return (
        <div className="grid gap-3" role="status" aria-live="polite">
            <div className="flex justify-between gap-3 text-sm text-umber">
                <span>
                    {isUnreachable
                        ? 'Lost contact with Modly. Is it still running?'
                        : isWaiting
                          ? 'Waiting for Modly to start…'
                          : (job.step ?? 'Building your 3D room…')}
                </span>
                {!isUnreachable && (
                    <span className="tabular-nums">{job.progress}%</span>
                )}
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-sand">
                <div
                    className={cn(
                        'h-full rounded-full bg-brand transition-[width] duration-500',
                        isWaiting && 'animate-pulse',
                    )}
                    style={{ width: `${Math.max(job.progress, 3)}%` }}
                />
            </div>
            <p className="text-sm text-umber">
                Generating “{job.name}”. This usually takes a few minutes; the
                editor opens by itself when the room is ready. You can keep this
                page open in the background.
            </p>
        </div>
    );
}
