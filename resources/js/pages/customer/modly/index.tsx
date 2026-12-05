import { Head, useForm } from '@inertiajs/react';
import { Image, Loader2, Sparkles, Upload } from 'lucide-react';
import type { FormEvent } from 'react';
import { useState } from 'react';
import { SiteButton } from '@/components/site/site-button';
import { SelectField, TextAreaField, TextField } from '@/components/site/site-field';
import { display } from '@/components/site/site-text';
import PageHeader from '@/components/studio/page-header';
import { generate } from '@/routes/customer/modly';
import type { Option } from '@/types';

type Props = {
    models: { id: string; name: string }[];
};

export default function ModlyGenerate({ models }: Props) {
    const form = useForm({
        name: '',
        brand: '',
        description: '',
        category: '',
        price: '',
        condition: 'new',
        length_m: '',
        width_m: '',
        height_m: '',
        defect_notes: '',
        model_id: '',
        image: null as File | null,
    });
    const [preview, setPreview] = useState<string | null>(null);
    const [progress, setProgress] = useState<{ step: string; pct: number } | null>(null);

    const categories: Option[] = [
        { value: 'sofa', label: 'Sofa' },
        { value: 'chair', label: 'Chair' },
        { value: 'table', label: 'Table' },
        { value: 'bed', label: 'Bed' },
        { value: 'storage', label: 'Storage' },
        { value: 'desk', label: 'Desk' },
        { value: 'lighting', label: 'Lighting' },
        { value: 'rug', label: 'Rug' },
        { value: 'decor', label: 'Decor' },
    ];

    const conditions: Option[] = [
        { value: 'new', label: 'New' },
        { value: 'second_hand', label: 'Second-hand' },
    ];

    function handleImageChange(event: React.ChangeEvent<HTMLInputElement>) {
        const file = event.target.files?.[0];
        if (file) {
            form.setData('image', file);
            setPreview(URL.createObjectURL(file));
        }
    }

    function submit(event: FormEvent) {
        event.preventDefault();
        form.post(generate().url, {
            onBefore: () => setProgress({ step: 'Uploading image…', pct: 10 }),
            onProgress: (event) => {
                if (event && 'lengthComputable' in event && event.lengthComputable) {
                    setProgress({ step: 'Generating 3D model…', pct: 10 + Math.round((event.loaded / (event.total ?? 1)) * 80) });
                }
            },
            onFinish: () => setProgress({ step: 'Finalizing…', pct: 100 }),
        });
    }

    return (
        <>
            <Head title="Generate 3D Model with Modly AI" />
            <div className="grid gap-10">
                <PageHeader
                    eyebrow="AI Generation"
                    title="Generate 3D Model from Photo"
                    description="Upload a 2D photo of your furniture and Modly AI will create a 3D model. Free for your own items. Provider items still cost money when added to rooms."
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
                    {/* Form */}
                    <form onSubmit={submit} noValidate className="grid gap-8 lg:col-span-7">
                        <section aria-labelledby="photo-heading" className="grid gap-4">
                            <h2 id="photo-heading" className={display} style={{ fontSize: '1.875rem' }}>
                                1. Upload a photo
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
                                        <span>Click or drag a photo here</span>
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
                            <p className="text-xs text-umber">JPG, PNG, WebP · up to 10 MB · best results with clean background</p>
                        </section>

                        <section aria-labelledby="details-heading" className="grid gap-4">
                            <h2 id="details-heading" className={display} style={{ fontSize: '1.875rem' }}>
                                2. Product details
                            </h2>
                            <div className="grid gap-6 sm:grid-cols-2">
                                <TextField
                                    id="name"
                                    label="Name"
                                    value={form.data.name}
                                    onChange={(e) => form.setData('name', e.target.value)}
                                    error={form.errors.name}
                                    placeholder="Oak sideboard"
                                    required
                                />
                                <TextField
                                    id="brand"
                                    label="Brand"
                                    value={form.data.brand}
                                    onChange={(e) => form.setData('brand', e.target.value)}
                                    placeholder="Optional"
                                />
                                <SelectField
                                    id="category"
                                    label="Category"
                                    value={form.data.category}
                                    onChange={(e) => form.setData('category', e.target.value)}
                                    options={categories}
                                    placeholder="Choose a category"
                                    error={form.errors.category}
                                    required
                                />
                                <TextField
                                    id="price"
                                    label="Price (RM)"
                                    type="number"
                                    inputMode="decimal"
                                    min={0}
                                    step="0.01"
                                    value={form.data.price}
                                    onChange={(e) => form.setData('price', e.target.value)}
                                    error={form.errors.price}
                                    placeholder="1200"
                                    required
                                />
                            </div>

                            <fieldset className="grid gap-3">
                                <legend className="mb-2 text-sm font-medium text-espresso">Condition</legend>
                                <div className="grid grid-cols-2 gap-3">
                                    {conditions.map((condition) => (
                                        <label key={condition.value} className="flex h-12 cursor-pointer items-center gap-3 rounded-[6px] border bg-paper px-4 text-sm transition-colors has-[:focus-visible]:shadow-[0_0_0_3px_rgb(180_83_42/0.18)]"
                                            style={{
                                                borderColor: form.data.condition === condition.value ? 'var(--color-brand)' : 'var(--color-hairline)',
                                                color: form.data.condition === condition.value ? 'var(--color-espresso)' : 'var(--color-umber)',
                                            }}
                                        >
                                            <input
                                                type="radio"
                                                name="condition"
                                                value={condition.value}
                                                checked={form.data.condition === condition.value}
                                                onChange={() => form.setData('condition', condition.value)}
                                                className="size-4 accent-[var(--color-brand)]"
                                            />
                                            {condition.label}
                                        </label>
                                    ))}
                                </div>
                                {form.errors.condition && <p role="alert" className="text-sm text-warning">{form.errors.condition}</p>}
                            </fieldset>

                            <fieldset className="grid gap-3">
                                <legend className="mb-2 text-sm font-medium text-espresso">Real size, in metres</legend>
                                <div className="grid grid-cols-3 gap-3">
                                    {(['length_m', 'width_m', 'height_m'] as const).map((field) => (
                                        <TextField
                                            key={field}
                                            id={field}
                                            label={field === 'length_m' ? 'Length' : field === 'width_m' ? 'Width' : 'Height'}
                                            type="number"
                                            inputMode="decimal"
                                            min={0.05}
                                            step="0.01"
                                            value={form.data[field]}
                                            onChange={(e) => form.setData(field, e.target.value)}
                                            error={form.errors[field]}
                                            placeholder="0.80"
                                            required
                                        />
                                    ))}
                                </div>
                            </fieldset>

                            <TextAreaField
                                id="description"
                                label="Description"
                                value={form.data.description}
                                onChange={(e) => form.setData('description', e.target.value)}
                                placeholder="Materials, finish, what makes it good."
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

                    {/* Progress / Result */}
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
                                    <Image className="size-12 text-green-600" aria-hidden="true" />
                                    <p>Photo ready. Fill in details and generate.</p>
                                </div>
                            ) : (
                                <div className="grid justify-items-center gap-3 text-center text-umber">
                                    <Sparkles className="size-12" aria-hidden="true" />
                                    <p>Upload a photo to start generating your 3D model.</p>
                                </div>
                            )}

                            {form.recentlySuccessful && (
                                <p className="rounded-[6px] bg-brand/10 px-4 py-3 text-sm text-brand-strong">
                                    Model generated! Redirecting to editor…
                                </p>
                            )}
                        </div>

                        <div className="rounded-[6px] border border-hairline bg-paper p-6 text-sm text-umber">
                            <h4 className="font-medium text-espresso mb-3">How it works</h4>
                            <ul className="grid gap-2">
                                <li>• Upload a clear photo of your furniture (plain background works best)</li>
                                <li>• Modly AI generates a .glb 3D model with textures</li>
                                <li>• Your generated models are <strong>free</strong> to use in your rooms</li>
                                <li>• Provider furniture from the marketplace still costs money when added</li>
                                <li>• You can edit, publish, or keep as draft</li>
                            </ul>
                        </div>
                    </aside>
                </div>
            </div>
        </>
    );
}
