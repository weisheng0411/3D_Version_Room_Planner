import { useForm } from '@inertiajs/react';
import { ArrowUpRight, Box, FileCheck2, Sparkles, X } from 'lucide-react';
import type { FormEvent } from 'react';
import { useEffect, useMemo, useState } from 'react';
import FileDrop from '@/components/provider/file-drop';
import { SiteButton } from '@/components/site/site-button';
import { TextAreaField, TextField } from '@/components/site/site-field';
import { SelectField } from '@/components/site/site-field';
import { display } from '@/components/site/site-text';
import UploadProgress, { megabytes } from '@/components/studio/upload-progress';
import FitNotice from '@/components/three/fit-notice';
import ModelViewer from '@/components/three/model-viewer';
import type { FitResult } from '@/lib/three/fit-model';
import { forgetModel } from '@/lib/three/load-model';
import { cn } from '@/lib/utils';
import { store, update } from '@/routes/provider/products';
import type { Option, Product } from '@/types';

const MODEL_EXTENSIONS = ['glb', 'gltf'];

type ProductFormData = {
    name: string;
    brand: string;
    description: string;
    category: string;
    price: string;
    condition: string;
    length_m: string;
    width_m: string;
    height_m: string;
    defect_notes: string;
    model: File | null;
    photo: File | null;
};

type Props = {
    categories: Option[];
    conditions: Option[];
    hi3dUrl: string;
    product?: Product;
};

const positive = (value: string) => {
    const number = Number(value);

    return Number.isFinite(number) && number > 0 ? number : null;
};

export default function ProductForm({
    categories,
    conditions,
    hi3dUrl,
    product,
}: Props) {
    const form = useForm<ProductFormData>({
        name: product?.name ?? '',
        brand: product?.brand ?? '',
        description: product?.description ?? '',
        category: product?.category ?? '',
        price: product ? String(product.price) : '',
        condition: product?.condition ?? 'new',
        length_m: product ? String(product.length_m) : '',
        width_m: product ? String(product.width_m) : '',
        height_m: product ? String(product.height_m) : '',
        defect_notes: product?.defect_notes ?? '',
        model: null,
        photo: null,
    });
    const [fit, setFit] = useState<FitResult | null>(null);
    const [previewError, setPreviewError] = useState<string | null>(null);

    const isSecondHand = form.data.condition === 'second_hand';
    const localUrl = useMemo(
        () => (form.data.model ? URL.createObjectURL(form.data.model) : null),
        [form.data.model],
    );

    useEffect(
        () => () => {
            if (localUrl) {
                URL.revokeObjectURL(localUrl);
                forgetModel(localUrl);
            }
        },
        [localUrl],
    );

    const previewUrl = localUrl ?? product?.model_url ?? null;
    const length = positive(form.data.length_m);
    const width = positive(form.data.width_m);
    const height = positive(form.data.height_m);
    const statedSize =
        length && width && height ? { length, width, height } : undefined;

    function chooseModel(files: File[]) {
        const file = files[0];

        if (!file) {
            return;
        }

        const extension = file.name.split('.').pop()?.toLowerCase() ?? '';

        if (!MODEL_EXTENSIONS.includes(extension)) {
            form.setError(
                'model',
                'Only .glb or .gltf files can be uploaded. Export the model as glTF 2.0 and try again.',
            );

            return;
        }

        form.clearErrors('model');
        setPreviewError(null);
        form.setData('model', file);
    }

    function submit(event: FormEvent) {
        event.preventDefault();

        if (previewError && form.data.model) {
            form.setError(
                'model',
                'This model could not be opened in the preview, so it would not show in rooms either. Choose another file.',
            );

            return;
        }

        const options = {
            preserveScroll: true,
            onSuccess: () => form.reset('model', 'photo'),
        };

        if (product) {
            form.transform((data) => ({ ...data, _method: 'put' }));
            form.post(update(product.id).url, options);
        } else {
            form.post(store().url, options);
        }
    }

    return (
        <form onSubmit={submit} noValidate className="grid gap-10">
            <div className="grid gap-12 lg:grid-cols-12 lg:gap-10">
                <section
                    aria-labelledby="details-heading"
                    className="grid content-start gap-6 lg:col-span-6"
                >
                    <h2
                        id="details-heading"
                        className={cn(display, 'text-3xl')}
                    >
                        Details
                    </h2>

                    <div className="grid gap-3">
                        {product?.photo_url && (
                            <img
                                src={product.photo_url}
                                alt={product.name}
                                className="size-24 rounded-[6px] object-cover"
                            />
                        )}
                        <FileDrop
                            label={
                                product?.photo_url
                                    ? 'Replace product photo'
                                    : 'Upload a product photo'
                            }
                            hint="JPEG, PNG or WebP · up to 8 MB"
                            accept="image/jpeg,image/png,image/webp"
                            disabled={form.processing}
                            error={form.errors.photo}
                            onFiles={(files) =>
                                form.setData('photo', files[0] ?? null)
                            }
                        >
                            {form.data.photo && (
                                <button
                                    type="button"
                                    className="text-sm text-umber underline"
                                    onClick={() => form.setData('photo', null)}
                                >
                                    Remove {form.data.photo.name}
                                </button>
                            )}
                        </FileDrop>
                    </div>

                    <div className="grid gap-6 sm:grid-cols-2">
                        <TextField
                            id="name"
                            label="Product name"
                            value={form.data.name}
                            onChange={(event) =>
                                form.setData('name', event.target.value)
                            }
                            error={form.errors.name}
                            placeholder="Oak sideboard"
                            required
                        />
                        <TextField
                            id="brand"
                            label="Brand"
                            value={form.data.brand}
                            onChange={(event) =>
                                form.setData('brand', event.target.value)
                            }
                            error={form.errors.brand}
                            placeholder="Brand or maker"
                            required
                        />
                        <SelectField
                            id="category"
                            label="Category"
                            value={form.data.category}
                            onChange={(event) =>
                                form.setData('category', event.target.value)
                            }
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
                            onChange={(event) =>
                                form.setData('price', event.target.value)
                            }
                            error={form.errors.price}
                            placeholder="1200"
                            required
                        />
                    </div>

                    <fieldset className="grid gap-3">
                        <legend className="mb-2 text-sm font-medium text-espresso">
                            Condition
                        </legend>
                        <div className="grid grid-cols-2 gap-3">
                            {conditions.map((condition) => (
                                <label
                                    key={condition.value}
                                    className={cn(
                                        'flex h-12 cursor-pointer items-center gap-3 rounded-[6px] border bg-paper px-4 text-sm transition-colors',
                                        'has-[:focus-visible]:shadow-[0_0_0_3px_rgb(180_83_42/0.18)]',
                                        form.data.condition === condition.value
                                            ? 'border-brand text-espresso'
                                            : 'border-hairline text-umber hover:border-espresso/30',
                                    )}
                                >
                                    <input
                                        type="radio"
                                        name="condition"
                                        value={condition.value}
                                        checked={
                                            form.data.condition ===
                                            condition.value
                                        }
                                        onChange={() =>
                                            form.setData(
                                                'condition',
                                                condition.value,
                                            )
                                        }
                                        className="size-4 accent-[var(--color-brand)]"
                                    />
                                    {condition.label}
                                </label>
                            ))}
                        </div>
                        {form.errors.condition && (
                            <p role="alert" className="text-sm text-warning">
                                {form.errors.condition}
                            </p>
                        )}
                    </fieldset>

                    <fieldset className="grid gap-3">
                        <legend className="mb-2 text-sm font-medium text-espresso">
                            Real size, in metres
                        </legend>
                        <div className="grid grid-cols-3 gap-3">
                            {(
                                [
                                    ['length_m', 'Length (m)'],
                                    ['width_m', 'Width (m)'],
                                    ['height_m', 'Height (m)'],
                                ] as const
                            ).map(([field, label]) => (
                                <TextField
                                    key={field}
                                    id={field}
                                    label={label}
                                    type="number"
                                    inputMode="decimal"
                                    min={0.05}
                                    step="0.01"
                                    value={form.data[field]}
                                    onChange={(event) =>
                                        form.setData(field, event.target.value)
                                    }
                                    error={form.errors[field]}
                                    placeholder="0.80"
                                    required
                                />
                            ))}
                        </div>
                        <p className="text-xs text-umber">
                            The 3D model is scaled to this size in every
                            customer’s room.
                        </p>
                    </fieldset>

                    <TextAreaField
                        id="description"
                        label="Description"
                        value={form.data.description}
                        onChange={(event) =>
                            form.setData('description', event.target.value)
                        }
                        error={form.errors.description}
                        placeholder="Materials, finish, what makes it good."
                        required
                    />

                    {isSecondHand && (
                        <TextAreaField
                            id="defect_notes"
                            label="Wear and defects"
                            aside={
                                <span className="text-xs text-umber">
                                    Optional
                                </span>
                            }
                            value={form.data.defect_notes}
                            onChange={(event) =>
                                form.setData('defect_notes', event.target.value)
                            }
                            error={form.errors.defect_notes}
                            placeholder="Scratch on the left door, faded top."
                        />
                    )}
                </section>

                <section
                    aria-labelledby="model-heading"
                    className="grid content-start gap-5 lg:col-span-6"
                >
                    <div className="flex flex-wrap items-end justify-between gap-3">
                        <h2
                            id="model-heading"
                            className={cn(display, 'text-3xl')}
                        >
                            3D model
                        </h2>
                        <a
                            href={hi3dUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-sm text-brand-strong underline decoration-brand/30 underline-offset-4 hover:decoration-brand"
                            data-test="hi3d-link"
                        >
                            <Sparkles className="size-4" aria-hidden="true" />
                            Don’t have a 3D Model? Generate One with Hi3D
                            <ArrowUpRight
                                className="size-3.5"
                                aria-hidden="true"
                            />
                            <span className="sr-only">
                                (opens the Hi3D website in a new tab)
                            </span>
                        </a>
                    </div>

                    {previewUrl ? (
                        <ModelViewer
                            url={previewUrl}
                            size={statedSize}
                            showBox
                            onFit={setFit}
                            onError={setPreviewError}
                            className="aspect-[4/3] w-full"
                        />
                    ) : (
                        <div className="grid aspect-[4/3] place-items-center rounded-[6px] bg-paper text-sm text-umber ring-1 ring-hairline">
                            <span className="grid justify-items-center gap-2 px-6 text-center">
                                <Box
                                    className="size-6 text-umber/70"
                                    aria-hidden="true"
                                />
                                Upload a model to turn it around and zoom in
                                before you publish.
                            </span>
                        </div>
                    )}

                    {fit && statedSize && <FitNotice fit={fit} />}
                    {previewUrl && !statedSize && !previewError && (
                        <p className="text-xs text-umber">
                            Enter length, width and height to scale the preview.
                        </p>
                    )}

                    {product?.model_url && !form.data.model && (
                        <p className="flex items-center gap-2 rounded-[6px] bg-paper px-4 py-3 text-sm ring-1 ring-hairline">
                            <Box
                                className="size-4 text-umber"
                                aria-hidden="true"
                            />
                            Current model ·{' '}
                            {product.model_format?.toUpperCase()}
                            <span className="ml-auto text-xs text-umber">
                                Upload below to replace it
                            </span>
                        </p>
                    )}

                    <FileDrop
                        label={
                            form.data.model
                                ? 'Choose a different model'
                                : product?.model_url
                                  ? 'Replace the model: drop a .glb or .gltf file, or browse'
                                  : 'Drop a .glb or .gltf file, or browse'
                        }
                        hint="glTF 2.0 · .glb, or .gltf with embedded data"
                        accept=".glb,.gltf,model/gltf-binary,model/gltf+json"
                        disabled={form.processing}
                        error={form.errors.model}
                        onFiles={chooseModel}
                    >
                        {form.data.model && (
                            <p className="flex items-center gap-2 rounded-[6px] bg-brand/[0.08] px-4 py-3 text-sm text-brand-strong">
                                <FileCheck2
                                    className="size-4 shrink-0"
                                    aria-hidden="true"
                                />
                                <span className="truncate">
                                    {form.data.model.name}
                                </span>
                                <span className="ml-auto shrink-0 tabular-nums">
                                    {megabytes(form.data.model.size)}
                                </span>
                                <button
                                    type="button"
                                    onClick={() => {
                                        form.setData('model', null);
                                        setPreviewError(null);
                                    }}
                                    aria-label="Remove chosen model"
                                    className="grid size-7 place-items-center rounded-[4px] hover:bg-brand/10"
                                >
                                    <X className="size-4" aria-hidden="true" />
                                </button>
                            </p>
                        )}
                    </FileDrop>
                </section>
            </div>

            <div className="sticky bottom-0 z-10 -mx-5 grid gap-3 border-t border-hairline bg-canvas/95 px-5 py-4 backdrop-blur-md sm:-mx-10 sm:px-10">
                {form.progress && (
                    <UploadProgress
                        percentage={form.progress.percentage ?? 0}
                        bytes={form.data.model?.size ?? 0}
                    />
                )}
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <p
                        role="status"
                        className={cn(
                            'text-sm',
                            form.hasErrors ? 'text-warning' : 'text-umber',
                        )}
                    >
                        {form.hasErrors
                            ? 'Some fields need attention.'
                            : form.recentlySuccessful
                              ? 'Saved.'
                              : form.isDirty
                                ? 'Unsaved changes.'
                                : ''}
                    </p>
                    <SiteButton
                        type="submit"
                        isLoading={form.processing}
                        loadingLabel={form.progress ? 'Uploading…' : 'Saving…'}
                        data-test="save-product-button"
                    >
                        {product ? 'Save changes' : 'Save as draft'}
                    </SiteButton>
                </div>
            </div>
        </form>
    );
}
