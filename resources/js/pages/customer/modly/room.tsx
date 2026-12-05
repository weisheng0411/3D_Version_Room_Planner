import { Head, useForm } from '@inertiajs/react';
import { Sparkles } from 'lucide-react';
import type { FormEvent } from 'react';
import { PhotoPicker } from '@/components/modly/photo-picker';
import { SiteButton } from '@/components/site/site-button';
import { SelectField, TextField } from '@/components/site/site-field';
import { display } from '@/components/site/site-text';
import PageHeader from '@/components/studio/page-header';
import { generate } from '@/routes/customer/modly/room';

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

    function submit(event: FormEvent) {
        event.preventDefault();
        form.post(generate().url, { forceFormData: true });
    }

    return (
        <>
            <Head title="Generate 3D Room" />
            <div className="grid gap-10">
                <PageHeader
                    eyebrow="AI Generation"
                    title="Generate 3D Room from Photo"
                    description="Upload a photo of your room and Modly AI will create a 3D room model. Then add furniture from the marketplace."
                />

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
                            <PhotoPicker
                                file={form.data.image}
                                onChange={(file) => form.setData('image', file)}
                                error={form.errors.image}
                                disabled={form.processing}
                                hint="JPG, PNG, WebP · up to 10 MB · best results with a well-lit photo that shows the corners"
                            />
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
                                error={form.errors.budget}
                                placeholder="5000"
                                aside={
                                    <span className="text-xs text-umber">
                                        Optional
                                    </span>
                                }
                            />
                            <SelectField
                                id="model_id"
                                label="Modly model"
                                value={form.data.model_id}
                                onChange={(e) =>
                                    form.setData('model_id', e.target.value)
                                }
                                options={[
                                    { value: '', label: 'Default' },
                                    ...models.map((m) => ({
                                        value: m.id,
                                        label: m.name,
                                    })),
                                ]}
                                error={form.errors.model_id}
                            />
                        </section>

                        <SiteButton
                            type="submit"
                            isLoading={form.processing}
                            loadingLabel="Generating… this can take a few minutes"
                            className="justify-self-start"
                        >
                            <Sparkles className="size-4" aria-hidden="true" />
                            Generate 3D room
                        </SiteButton>
                    </form>

                    <aside className="lg:col-span-5">
                        <div className="rounded-[6px] border border-hairline bg-paper p-6 text-sm text-umber">
                            <h3 className="mb-3 font-medium text-espresso">
                                How it works
                            </h3>
                            <ul className="grid gap-2">
                                <li>
                                    • Upload a clear photo of your room
                                    (well-lit, showing corners works best)
                                </li>
                                <li>• Modly AI generates a .glb 3D room model</li>
                                <li>
                                    • Your generated rooms are{' '}
                                    <strong>free</strong> to use
                                </li>
                                <li>
                                    • Add furniture from the marketplace
                                    (provider items cost money)
                                </li>
                            </ul>
                        </div>
                    </aside>
                </div>
            </div>
        </>
    );
}
