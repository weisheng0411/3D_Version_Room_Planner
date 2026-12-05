import { Head, useForm } from '@inertiajs/react';
import { Home, Loader2, Sparkles, Upload } from 'lucide-react';
import type { FormEvent } from 'react';
import { useState } from 'react';
import { SiteButton } from '@/components/site/site-button';
import { TextField } from '@/components/site/site-field';
import { display } from '@/components/site/site-text';
import PageHeader from '@/components/studio/page-header';
import { index as modlyRoomIndex } from '@/routes/customer/modly/room';
import type { Option } from '@/types';

type Props = {
    models: { id: string; name: string }[];
};

export default function ModlyGenerateRoom({ models }: Props) {
    const form = useForm({
        name: '',
        budget: '',
        model_id: '',
        image: null as File | null,
    });
    const [preview, setPreview] = useState<string | null>(null);
    const [progress, setProgress] = useState<{ step: string; pct: number } | null>(null);

    function handleImageChange(event: React.ChangeEvent<HTMLInputElement>) {
        const file = event.target.files?.[0];
        if (file) {
            form.setData('image', file);
            setPreview(URL.createObjectURL(file));
        }
    }

    function submit(event: FormEvent) {
        event.preventDefault();
        form.post('/customer/generate-room', {
            onBefore: () => setProgress({ step: 'Uploading image…', pct: 10 }),
            onProgress: (event) => {
                if (event && 'lengthComputable' in event && event.lengthComputable) {
                    setProgress({ step: 'Generating 3D room…', pct: 10 + Math.round((event.loaded / (event.total ?? 1)) * 80) });
                }
            },
            onFinish: () => setProgress({ step: 'Finalizing…', pct: 100 }),
        });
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
                            disabled={form.processing}
                        >
                            Clear form
                        </SiteButton>
                    }
                />

                <div className="grid gap-8 lg:grid-cols-12">
                    <form onSubmit={submit} noValidate className="grid gap-8 lg:col-span-7">
                        <section aria-labelledby="photo-heading" className="grid gap-4">
                            <h2 id="photo-heading" className={display} style={{ fontSize: '1.875rem' }}>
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
                                        <Upload className="size-8" aria-hidden="true" />
                                        <span>Click or drag a room photo here</span>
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
                            <p className="text-xs text-umber">JPG, PNG, WebP · up to 10 MB · best results with well-lit room photo</p>
                        </section>

                        <section aria-labelledby="details-heading" className="grid gap-4">
                            <h2 id="details-heading" className={display} style={{ fontSize: '1.875rem' }}>
                                2. Project details
                            </h2>
                            <TextField
                                id="name"
                                label="Project name"
                                value={form.data.name}
                                onChange={(e) => form.setData('name', e.target.value)}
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
                                onChange={(e) => form.setData('budget', e.target.value)}
                                placeholder="5000"
                                aside={<span className="text-xs text-umber">Optional</span>}
                            />
                            <SelectField
                                id="model_id"
                                label="Modly Model"
                                value={form.data.model_id}
                                onChange={(e) => form.setData('model_id', e.target.value)}
                                options={[
                                    { value: '', label: 'Default (sf3d)' },
                                    ...models.map((m) => ({ value: m.id, label: m.name })),
                                ]}
                                placeholder="Use default"
                            />
                        </section>
                    </form>

                    <aside className="grid gap-6 lg:col-span-5">
                        <div className="grid gap-4 rounded-[6px] border border-hairline bg-paper p-6">
                            <h3 className="flex items-center gap-2 font-medium text-espresso">
                                <Sparkles className="size-5 text-brand" aria-hidden="true" />
                                Generation Progress
                            </h3>

                            {progress ? (
                                <div className="grid gap-3">
                                    <div className="flex justify-between text-sm text-umber">
                                        <span>{progress.step}</span>
                                        <span className="tabular-nums">{progress.pct}%</span>
                                    </div>
                                    <div className="h-2 overflow-hidden rounded-full bg-sand">
                                        <div
                                            className="h-full rounded-full bg-brand transition-[width] duration-300"
                                            style={{ width: `${progress.pct}%` }}
                                        />
                                    </div>
                                    <Loader2 className="mx-auto size-8 animate-spin text-brand" aria-hidden="true" />
                                </div>
                            ) : preview ? (
                                <div className="grid justify-items-center gap-3 text-center text-umber">
                                    <Home className="size-12 text-green-600" aria-hidden="true" />
                                    <p>Photo ready. Fill in details and generate.</p>
                                </div>
                            ) : (
                                <div className="grid justify-items-center gap-3 text-center text-umber">
                                    <Sparkles className="size-12" aria-hidden="true" />
                                    <p>Upload a photo to start generating your 3D room.</p>
                                </div>
                            )}

                            {form.recentlySuccessful && (
                                <p className="rounded-[6px] bg-brand/10 px-4 py-3 text-sm text-brand-strong">
                                    Room generated! Redirecting to editor…
                                </p>
                            )}
                        </div>

                        <div className="rounded-[6px] border border-hairline bg-paper p-6 text-sm text-umber">
                            <h4 className="font-medium text-espresso mb-3">How it works</h4>
                            <ul className="grid gap-2">
                                <li>• Upload a clear photo of your room (well-lit, showing corners works best)</li>
                                <li>• Modly AI generates a .glb 3D room model</li>
                                <li>• Your generated rooms are <strong>free</strong> to use</li>
                                <li>• Add furniture from the marketplace (provider items cost money)</li>
                                <li>• Save layouts, duplicate, share</li>
                            </ul>
                        </div>
                    </aside>
                </div>
            </div>
        </>
    );
}

// Need to import SelectField
import { SelectField } from '@/components/site/site-field';
