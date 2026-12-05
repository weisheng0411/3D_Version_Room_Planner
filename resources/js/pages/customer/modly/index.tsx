import { Head, Link, useForm } from '@inertiajs/react';
import { Sparkles } from 'lucide-react';
import type { FormEvent } from 'react';
import { PhotoPicker } from '@/components/modly/photo-picker';
import { SiteButton } from '@/components/site/site-button';
import {
    SelectField,
    TextAreaField,
    TextField,
} from '@/components/site/site-field';
import { display } from '@/components/site/site-text';
import PageHeader from '@/components/studio/page-header';
import { create as createProject } from '@/routes/customer/projects';
import { generate } from '@/routes/customer/modly';
import type { Option } from '@/types';

type Props = {
    models: { id: string; name: string }[];
    projects: { id: number; name: string }[];
    categories: Option[];
};

export default function ModlyGenerate({ models, projects, categories }: Props) {
    const form = useForm({
        name: '',
        description: '',
        category: '',
        length_m: '',
        width_m: '',
        height_m: '',
        project_id: projects[0] ? String(projects[0].id) : '',
        model_id: '',
        image: null as File | null,
    });

    function submit(event: FormEvent) {
        event.preventDefault();
        form.post(generate().url, { forceFormData: true });
    }

    return (
        <>
            <Head title="Generate 3D Furniture" />
            <div className="grid gap-10">
                <PageHeader
                    eyebrow="AI Generation"
                    title="Generate 3D Model from Photo"
                    description="Upload a photo of furniture you already own. Modly AI turns it into a 3D piece and places it in one of your rooms, free of charge."
                />

                {projects.length === 0 ? (
                    <div className="grid justify-items-start gap-4 rounded-[6px] border border-hairline bg-paper p-6 text-umber">
                        <p>
                            Generated pieces are placed straight into a room.
                            Create a room first.
                        </p>
                        <Link
                            href={createProject()}
                            className="font-medium text-brand underline"
                        >
                            Create a room
                        </Link>
                    </div>
                ) : (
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
                                    1. Upload a photo
                                </h2>
                                <PhotoPicker
                                    file={form.data.image}
                                    onChange={(file) =>
                                        form.setData('image', file)
                                    }
                                    error={form.errors.image}
                                    disabled={form.processing}
                                    hint="JPG, PNG, WebP · up to 10 MB · best results with a plain background"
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
                                    2. Piece details
                                </h2>
                                <div className="grid gap-6 sm:grid-cols-2">
                                    <TextField
                                        id="name"
                                        label="Name"
                                        value={form.data.name}
                                        onChange={(e) =>
                                            form.setData('name', e.target.value)
                                        }
                                        error={form.errors.name}
                                        placeholder="Oak sideboard"
                                        required
                                    />
                                    <SelectField
                                        id="category"
                                        label="Category"
                                        value={form.data.category}
                                        onChange={(e) =>
                                            form.setData(
                                                'category',
                                                e.target.value,
                                            )
                                        }
                                        options={categories}
                                        placeholder="Choose a category"
                                        error={form.errors.category}
                                        required
                                    />
                                    <SelectField
                                        id="project_id"
                                        label="Place it in"
                                        value={form.data.project_id}
                                        onChange={(e) =>
                                            form.setData(
                                                'project_id',
                                                e.target.value,
                                            )
                                        }
                                        options={projects.map((project) => ({
                                            value: String(project.id),
                                            label: project.name,
                                        }))}
                                        error={form.errors.project_id}
                                        required
                                    />
                                    <SelectField
                                        id="model_id"
                                        label="Modly model"
                                        value={form.data.model_id}
                                        onChange={(e) =>
                                            form.setData(
                                                'model_id',
                                                e.target.value,
                                            )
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
                                </div>

                                <fieldset className="grid gap-3">
                                    <legend className="mb-2 text-sm font-medium text-espresso">
                                        Real size, in metres
                                    </legend>
                                    <div className="grid grid-cols-3 gap-3">
                                        {(
                                            [
                                                'length_m',
                                                'width_m',
                                                'height_m',
                                            ] as const
                                        ).map((field) => (
                                            <TextField
                                                key={field}
                                                id={field}
                                                label={
                                                    field === 'length_m'
                                                        ? 'Length (m)'
                                                        : field === 'width_m'
                                                          ? 'Width (m)'
                                                          : 'Height (m)'
                                                }
                                                type="number"
                                                inputMode="decimal"
                                                min={0.05}
                                                step="0.01"
                                                value={form.data[field]}
                                                onChange={(e) =>
                                                    form.setData(
                                                        field,
                                                        e.target.value,
                                                    )
                                                }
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
                                    onChange={(e) =>
                                        form.setData(
                                            'description',
                                            e.target.value,
                                        )
                                    }
                                    error={form.errors.description}
                                    placeholder="Optional"
                                />
                            </section>

                            <SiteButton
                                type="submit"
                                isLoading={form.processing}
                                loadingLabel="Generating… this can take a few minutes"
                                className="justify-self-start"
                            >
                                <Sparkles className="size-4" aria-hidden="true" />
                                Generate 3D piece
                            </SiteButton>
                        </form>

                        <aside className="lg:col-span-5">
                            <div className="rounded-[6px] border border-hairline bg-paper p-6 text-sm text-umber">
                                <h3 className="mb-3 font-medium text-espresso">
                                    How it works
                                </h3>
                                <ul className="grid gap-2">
                                    <li>
                                        • Upload a clear photo of your furniture
                                        (plain background works best)
                                    </li>
                                    <li>
                                        • Modly AI generates a .glb 3D model
                                    </li>
                                    <li>
                                        • The piece is placed in the room you
                                        choose, sized to the measurements you
                                        typed
                                    </li>
                                    <li>
                                        • Your own pieces are{' '}
                                        <strong>free</strong> and never listed
                                        on the marketplace
                                    </li>
                                </ul>
                            </div>
                        </aside>
                    </div>
                )}
            </div>
        </>
    );
}
