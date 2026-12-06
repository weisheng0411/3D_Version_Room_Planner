import { useForm } from '@inertiajs/react';
import { Box, FileCheck2, Send, Sparkles, UploadCloud, X } from 'lucide-react';
import type { FormEvent } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import FileDrop from '@/components/provider/file-drop';
import {
    CategoryPicker,
    CharacterCount,
    ConditionPicker,
    DescriptionGuide,
    DetailGroup,
} from '@/components/provider/details-fields';
import FormStepper, {
    spotlight,
    stepStates,
} from '@/components/provider/form-stepper';
import type { FormStep } from '@/components/provider/form-stepper';
import ModelFromPhoto from '@/components/provider/model-from-photo';
import type { PhotoDetails } from '@/components/provider/photo-details';
import ModelSizeHelper from '@/components/provider/model-size-helper';
import StepBadge from '@/components/provider/step-badge';
import { SiteButton } from '@/components/site/site-button';
import { TextAreaField, TextField } from '@/components/site/site-field';
import { display } from '@/components/site/site-text';
import UploadProgress, { megabytes } from '@/components/studio/upload-progress';
import FitNotice from '@/components/three/fit-notice';
import ModelViewer from '@/components/three/model-viewer';
import type { FitResult } from '@/lib/three/fit-model';
import { forgetModel } from '@/lib/three/load-model';
import { snapshot } from '@/lib/three/snapshot';
import { formatMoney } from '@/lib/money';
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

/** The details publishing needs, by field and the name shown for it. */
const DETAIL_FIELDS = [
    ['name', 'Name'],
    ['brand', 'Brand'],
    ['category', 'Category'],
    ['price', 'Price'],
    ['description', 'Description'],
] as const;

const SIZE_FIELDS = [
    ['length_m', 'Length'],
    ['width_m', 'Width'],
    ['height_m', 'Height'],
] as const;

type MissingPart = {
    label: string;
    /** The id of the field or section to jump to. */
    target: string;
    field: keyof ProductFormData | null;
    message: string;
};

/** The three size fields share one "Real size" chip in the save bar. */
function chipLabel(part: MissingPart): string {
    return part.target === 'size-heading' ? 'Real size' : part.label;
}

type Props = {
    categories: Option[];
    conditions: Option[];
    product?: Product;
};

const positive = (value: string) => {
    const number = Number(value);

    return Number.isFinite(number) && number > 0 ? number : null;
};

export default function ProductForm({
    categories,
    conditions,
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
    const [isDrawingThumbnail, setIsDrawingThumbnail] = useState(false);
    /** Which save button was pressed, so only that one shows it is working. */
    const [intent, setIntent] = useState<'save' | 'publish'>('save');
    /** Whether the model comes from a Modly photo or an uploaded file. */
    const [modelSource, setModelSource] = useState<'photo' | 'file'>(
        product?.model_url ? 'file' : 'photo',
    );
    /** Fields marked red because publishing needs them. */
    const flagged = useRef(new Set<keyof ProductFormData>());

    const isSecondHand = form.data.condition === 'second_hand';
    const parsedPrice = Number.parseFloat(form.data.price);
    const price =
        Number.isFinite(parsedPrice) && parsedPrice >= 0 ? parsedPrice : null;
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

    /** Start a new "Prompt: " line in the description and put the cursor there. */
    function addDescriptionLine(prompt: string) {
        const current = form.data.description.replace(/\s+$/, '');
        const next = `${current}${current ? '\n' : ''}${prompt}: `;

        form.setData('description', next);
        window.requestAnimationFrame(() => {
            const field = document.getElementById('description');

            if (field instanceof HTMLTextAreaElement) {
                field.focus();
                field.setSelectionRange(next.length, next.length);
            }
        });
    }

    /**
     * A model Modly made from a photo: used like an uploaded file, and the
     * photo becomes the product photo when there is none yet.
     */
    function useGeneratedModel(model: File, photo: File) {
        chooseModel([model]);

        if (!form.data.photo && !product?.photo_url) {
            form.setData((data) => ({ ...data, photo }));
        }
    }

    /**
     * Gemini's draft of the listing, read from the same photo: fills in the
     * details and size, and the photo becomes the product photo if needed.
     */
    function useDetailsFromPhoto(details: PhotoDetails, photo: File) {
        const filled = {
            name: details.name,
            category: details.category,
            description: details.description,
            length_m: details.length_m.toFixed(2),
            width_m: details.width_m.toFixed(2),
            height_m: details.height_m.toFixed(2),
        };
        const fields = Object.entries(filled)
            .filter(([, value]) => value !== '')
            .map(([field]) => field as keyof ProductFormData);

        form.setData((data) => ({
            ...data,
            ...Object.fromEntries(
                fields.map((field) => [
                    field,
                    filled[field as keyof typeof filled],
                ]),
            ),
            photo: data.photo ?? (product?.photo_url ? null : photo),
        }));
        form.clearErrors(...fields);
        fields.forEach((field) => flagged.current.delete(field));
    }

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

    /**
     * A still of the model to save with the product, so listings show a
     * picture instead of drawing the full model. Made when the model is new
     * or the product has no picture yet; null when it cannot be drawn.
     */
    async function drawThumbnail(): Promise<File | null> {
        const needsThumbnail =
            form.data.model !== null || !product?.thumbnail_url;

        if (!needsThumbnail || !previewUrl || !statedSize || previewError) {
            return null;
        }

        setIsDrawingThumbnail(true);

        try {
            const image = await snapshot(previewUrl, statedSize);
            const blob = await (await fetch(image)).blob();

            return new File(
                [blob],
                `thumbnail.${blob.type.split('/')[1] ?? 'png'}`,
                {
                    type: blob.type,
                },
            );
        } catch {
            return null;
        } finally {
            setIsDrawingThumbnail(false);
        }
    }

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        const submitter = (event.nativeEvent as SubmitEvent).submitter;
        const wantsPublish = submitter?.dataset.intent === 'publish';
        setIntent(wantsPublish ? 'publish' : 'save');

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
        const thumbnail = await drawThumbnail();

        form.transform((data) => ({
            ...data,
            ...(thumbnail ? { thumbnail } : {}),
            ...(wantsPublish ? { publish: true } : {}),
            ...(product ? { _method: 'put' } : {}),
        }));

        if (product) {
            form.post(update(product.id).url, options);
        } else {
            form.post(store().url, options);
        }
    }

    const steps: FormStep[] = [
        {
            key: 'details',
            label: 'Details',
            hint: 'Fill in the name, brand, category, price, condition and description.',
            target: 'details-heading',
            done: (
                ['name', 'brand', 'category', 'price', 'description'] as const
            ).every((field) => form.data[field].trim() !== ''),
        },
        {
            key: 'model',
            label: '3D model',
            hint: 'Make it from a photo with Modly, or upload a .glb or .gltf file, on the right.',
            target: 'model-heading',
            done: previewUrl !== null && !previewError,
        },
        {
            key: 'size',
            label: 'Real size',
            hint: 'Use “Measured from your 3D model”, or type one real measurement.',
            target: 'size-heading',
            done: statedSize !== undefined && fit?.strategy === 'exact',
        },
        {
            key: 'save',
            label: 'Save',
            hint:
                product?.status === 'published'
                    ? 'Press “Save changes” at the bottom of the page.'
                    : 'Press “Save as draft” or “Save & publish” at the bottom of the page.',
            target: 'save-bar',
            done: product !== undefined && !form.isDirty,
        },
        {
            key: 'publish',
            label: 'Publish',
            hint: 'Press “Save & publish” at the bottom, or Publish in the panel at the top.',
            target: 'save-bar',
            done: product?.status === 'published' && !form.isDirty,
        },
    ];
    const states = stepStates(steps);
    const isLive = product?.status === 'published';
    /**
     * Everything publishing still needs, in form order. Each names its
     * field (to mark it) or just its section (to jump there).
     */
    const missing: MissingPart[] = [
        ...DETAIL_FIELDS.filter(
            ([field]) => form.data[field].trim() === '',
        ).map(([field, label]) => ({
            label,
            target: field,
            field,
            message: `Fill in the ${label.toLowerCase()} to publish.`,
        })),
        ...(previewUrl === null || previewError
            ? [
                  {
                      label: '3D model',
                      target: 'model-heading',
                      field: 'model' as const,
                      message: previewError
                          ? 'This model could not be opened. Choose another file to publish.'
                          : 'Add the 3D model to publish: make it from a photo, or upload a .glb or .gltf file.',
                  },
              ]
            : []),
        ...(states[2] !== 'done'
            ? SIZE_FIELDS.filter(([field]) => !positive(form.data[field]))
                  .map(([field, label]): MissingPart => ({
                      label,
                      target: 'size-heading',
                      field,
                      message: `Enter the real ${label.toLowerCase()} in metres.`,
                  }))
                  .concat(
                      statedSize && previewUrl && !previewError
                          ? [
                                {
                                    label: 'Real size',
                                    target: 'size-heading',
                                    field: null,
                                    message: '',
                                },
                            ]
                          : [],
                  )
            : []),
    ];
    const canPublish = missing.length === 0;
    const missingFields = missing
        .map((part) => part.field)
        .filter((field) => field !== null)
        .join(',');

    /** A field marked by showMissing clears as soon as it is filled in. */
    useEffect(() => {
        const stillMissing = missingFields.split(',');
        const filled = [...flagged.current].filter(
            (field) => !stillMissing.includes(field),
        );

        if (filled.length > 0) {
            filled.forEach((field) => flagged.current.delete(field));
            form.clearErrors(...filled);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [missingFields]);

    /** Outline a missing part's section and put the cursor in its field. */
    function jumpTo(part: MissingPart) {
        spotlight(part.target);
        const field = part.field ? document.getElementById(part.field) : null;

        if (
            field instanceof HTMLInputElement ||
            field instanceof HTMLTextAreaElement ||
            field instanceof HTMLSelectElement
        ) {
            window.setTimeout(() => field.focus({ preventScroll: true }), 400);
        }
    }

    /**
     * The grey "Save & publish" was pressed: mark every missing field in red
     * and outline the first section that needs work.
     */
    function showMissing() {
        missing.forEach((part) => {
            if (part.field && part.message) {
                flagged.current.add(part.field);
                form.setError(part.field, part.message);
            }
        });

        if (missing[0]) {
            jumpTo(missing[0]);
        }
    }
    const publishError = (form.errors as Record<string, string | undefined>)
        .publish;
    /** The bar calls for a save once the steps before it are done or edits wait. */
    const saveIsUrgent =
        !form.hasErrors &&
        !form.processing &&
        (states[3] === 'next' || (product !== undefined && form.isDirty));

    return (
        <form onSubmit={submit} noValidate className="grid gap-10">
            <FormStepper steps={steps} />

            <div className="grid gap-12 lg:grid-cols-12 lg:gap-10">
                <section
                    aria-labelledby="details-heading"
                    data-step-section
                    className="grid content-start gap-6 lg:col-span-6"
                >
                    <h2
                        id="details-heading"
                        className={cn(
                            display,
                            'flex scroll-mt-28 items-center gap-3 text-3xl',
                        )}
                    >
                        <StepBadge number={1} state={states[0]} />
                        Details
                    </h2>

                    <p className="-mt-2 text-sm text-umber">
                        What customers read before they place it in a room.
                    </p>

                    <DetailGroup
                        title="The basics"
                        hint="The name and maker shown on its listing."
                    >
                        <div className="grid gap-5 sm:grid-cols-2">
                            <TextField
                                id="name"
                                label="Product name"
                                value={form.data.name}
                                onChange={(event) =>
                                    form.setData('name', event.target.value)
                                }
                                error={form.errors.name}
                                aside={
                                    <CharacterCount
                                        value={form.data.name}
                                        max={120}
                                    />
                                }
                                maxLength={120}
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
                                aside={
                                    <CharacterCount
                                        value={form.data.brand}
                                        max={120}
                                    />
                                }
                                maxLength={120}
                                placeholder="Brand or maker"
                                required
                            />
                        </div>
                    </DetailGroup>

                    <DetailGroup
                        title="Photo"
                        hint="Optional. A real photo shown on the marketplace beside the 3D model."
                    >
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
                                        onClick={() =>
                                            form.setData('photo', null)
                                        }
                                    >
                                        Remove {form.data.photo.name}
                                    </button>
                                )}
                            </FileDrop>
                        </div>
                    </DetailGroup>

                    <DetailGroup
                        title="Type"
                        hint="Customers filter the catalogue by this."
                    >
                        <CategoryPicker
                            categories={categories}
                            value={form.data.category}
                            error={form.errors.category}
                            onChange={(value) =>
                                form.setData('category', value)
                            }
                        />
                    </DetailGroup>

                    <DetailGroup
                        title="Price and condition"
                        hint="Room budgets add up the price of every piece."
                    >
                        <TextField
                            id="price"
                            label="Price"
                            prefix="RM"
                            type="number"
                            inputMode="decimal"
                            min={0}
                            step="0.01"
                            value={form.data.price}
                            onChange={(event) =>
                                form.setData('price', event.target.value)
                            }
                            error={form.errors.price}
                            aside={
                                price !== null && (
                                    <span className="text-xs text-umber tabular-nums">
                                        Shows as {formatMoney(price)}
                                    </span>
                                )
                            }
                            placeholder="1200"
                            required
                        />
                        <ConditionPicker
                            conditions={conditions}
                            value={form.data.condition}
                            error={form.errors.condition}
                            onChange={(value) =>
                                form.setData('condition', value)
                            }
                        />
                        {isSecondHand && (
                            <TextAreaField
                                id="defect_notes"
                                label="Wear and defects"
                                aside={
                                    <span className="text-xs text-umber">
                                        Optional · builds trust
                                    </span>
                                }
                                value={form.data.defect_notes}
                                onChange={(event) =>
                                    form.setData(
                                        'defect_notes',
                                        event.target.value,
                                    )
                                }
                                error={form.errors.defect_notes}
                                placeholder="Scratch on the left door, faded top."
                                className="min-h-20"
                            />
                        )}
                    </DetailGroup>

                    <DetailGroup
                        title="Description"
                        hint="Materials, finish and what makes it good."
                    >
                        <TextAreaField
                            id="description"
                            label="Description"
                            value={form.data.description}
                            onChange={(event) =>
                                form.setData('description', event.target.value)
                            }
                            error={form.errors.description}
                            aside={
                                <CharacterCount
                                    value={form.data.description}
                                    max={2000}
                                />
                            }
                            maxLength={2000}
                            placeholder="Solid oak frame with a natural oil finish. Three soft-close drawers."
                            className="min-h-36"
                            required
                        />
                        <DescriptionGuide
                            value={form.data.description}
                            onAdd={addDescriptionLine}
                        />
                    </DetailGroup>

                    <fieldset
                        id="size-heading"
                        data-step-section
                        className={cn(
                            'grid scroll-mt-28 gap-3 rounded-[6px] p-4 ring-1 transition-colors ring-inset',
                            states[2] === 'next'
                                ? 'bg-paper ring-2 ring-brand/60'
                                : 'ring-hairline',
                        )}
                    >
                        <legend className="sr-only">
                            Real size, in metres
                        </legend>
                        <p
                            aria-hidden="true"
                            className="flex items-center gap-3 text-sm font-medium text-espresso"
                        >
                            <StepBadge number={3} state={states[2]} />
                            Real size, in metres
                        </p>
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
                        {previewUrl && !previewError && (
                            <ModelSizeHelper
                                modelUrl={previewUrl}
                                statedSize={statedSize}
                                onApply={(size) =>
                                    form.setData((data) => ({
                                        ...data,
                                        length_m: size.length.toFixed(2),
                                        width_m: size.width.toFixed(2),
                                        height_m: size.height.toFixed(2),
                                    }))
                                }
                            />
                        )}
                    </fieldset>
                </section>

                <section
                    aria-labelledby="model-heading"
                    data-step-section
                    className="grid content-start gap-5 lg:col-span-6"
                >
                    <div className="flex flex-wrap items-end justify-between gap-3">
                        <h2
                            id="model-heading"
                            className={cn(
                                display,
                                'flex scroll-mt-28 items-center gap-3 text-3xl',
                            )}
                        >
                            <StepBadge number={2} state={states[1]} />
                            3D model
                        </h2>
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
                                Make the model from a photo or upload a 3D file,
                                then turn it around and zoom in before you
                                publish.
                            </span>
                        </div>
                    )}

                    {fit && statedSize && <FitNotice fit={fit} />}
                    {previewUrl && !statedSize && !previewError && (
                        <p className="text-xs text-umber">
                            Enter length, width and height to scale the preview.
                        </p>
                    )}

                    <div className="grid gap-2">
                        <div
                            role="group"
                            aria-label="How to add the 3D model"
                            className="grid grid-cols-2 rounded-[6px] bg-paper p-1 ring-1 ring-hairline"
                        >
                            {(
                                [
                                    ['photo', Sparkles, 'From a photo'],
                                    ['file', UploadCloud, 'Upload a 3D file'],
                                ] as const
                            ).map(([value, Icon, label]) => (
                                <button
                                    key={value}
                                    type="button"
                                    onClick={() => setModelSource(value)}
                                    aria-pressed={modelSource === value}
                                    className={cn(
                                        'flex min-w-0 items-center justify-center gap-2 rounded-[4px] px-3 py-2.5 text-sm font-medium whitespace-nowrap transition-colors',
                                        modelSource === value
                                            ? 'bg-espresso text-paper'
                                            : 'text-umber hover:text-espresso',
                                    )}
                                    data-test={`model-source-${value}`}
                                >
                                    <Icon
                                        className="size-4 shrink-0"
                                        aria-hidden="true"
                                    />
                                    {label}
                                </button>
                            ))}
                        </div>
                        <p className="text-xs text-umber">
                            {modelSource === 'photo'
                                ? 'No 3D model? Modly turns one photo of the piece into one, and Gemini drafts its details.'
                                : 'Already have one? Upload it as .glb, or .gltf with embedded data.'}
                        </p>
                    </div>

                    <div className={cn(modelSource !== 'photo' && 'hidden')}>
                        <ModelFromPhoto
                            disabled={form.processing}
                            onModel={useGeneratedModel}
                            categories={categories}
                            onDetails={useDetailsFromPhoto}
                        />
                    </div>

                    <div
                        className={cn(
                            'grid gap-5',
                            modelSource !== 'file' && 'hidden',
                        )}
                    >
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
                                        <X
                                            className="size-4"
                                            aria-hidden="true"
                                        />
                                    </button>
                                </p>
                            )}
                        </FileDrop>
                    </div>
                </section>
            </div>

            <div
                id="save-bar"
                data-step-section
                className={cn(
                    'sticky bottom-0 z-10 -mx-5 grid scroll-mt-28 gap-3 px-5 py-4 backdrop-blur-md transition-colors sm:-mx-10 sm:px-10',
                    saveIsUrgent
                        ? 'border-t-2 border-brand bg-paper/95 shadow-[0_-16px_36px_-24px_rgb(43_33_24/0.45)]'
                        : 'border-t-2 border-brand/35 bg-paper/95 shadow-[0_-12px_30px_-26px_rgb(43_33_24/0.4)]',
                )}
            >
                {form.progress && (
                    <UploadProgress
                        percentage={form.progress.percentage ?? 0}
                        bytes={form.data.model?.size ?? 0}
                    />
                )}
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div role="status" className="flex items-center gap-3">
                        <StepBadge number={4} state={states[3]} />
                        <span className="grid gap-0.5">
                            <span className="font-mono text-[11px] tracking-[0.16em] text-umber uppercase">
                                {isLive
                                    ? 'Step 4 · Save'
                                    : 'Steps 4 & 5 · Save or publish'}
                            </span>
                            <span
                                className={cn(
                                    'text-sm font-medium sm:text-base',
                                    form.hasErrors
                                        ? 'text-warning'
                                        : saveIsUrgent
                                          ? 'text-brand-strong'
                                          : 'text-espresso',
                                )}
                            >
                                {publishError
                                    ? publishError
                                    : form.hasErrors
                                      ? 'Some fields need attention. Check the red notes above.'
                                      : form.recentlySuccessful
                                        ? 'Saved.'
                                        : form.isDirty && product
                                          ? isLive
                                              ? 'You have unsaved changes. Save them to update the live listing.'
                                              : 'You have unsaved changes. Save as a draft, or save and publish.'
                                          : isLive
                                            ? 'All changes saved. This piece is live.'
                                            : product
                                              ? 'Saved as a draft. Publish when you’re ready.'
                                              : states[3] === 'next'
                                                ? 'Steps 1 to 3 are done. Save as a draft, or publish now.'
                                                : 'Finish steps 1 to 3, then save here.'}
                            </span>
                        </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                        {isLive ? (
                            <SiteButton
                                type="submit"
                                scale="lg"
                                data-intent="save"
                                isLoading={
                                    form.processing || isDrawingThumbnail
                                }
                                loadingLabel={
                                    isDrawingThumbnail
                                        ? 'Preparing picture…'
                                        : form.progress
                                          ? 'Uploading…'
                                          : 'Saving…'
                                }
                                className={cn(
                                    saveIsUrgent &&
                                        'shadow-[0_0_0_4px_rgb(180_83_42/0.18)]',
                                )}
                                data-test="save-product-button"
                            >
                                Save changes
                            </SiteButton>
                        ) : (
                            <>
                                <SiteButton
                                    type="submit"
                                    scale="lg"
                                    variant="outline"
                                    data-intent="save"
                                    isLoading={
                                        intent === 'save' &&
                                        (form.processing || isDrawingThumbnail)
                                    }
                                    loadingLabel={
                                        isDrawingThumbnail
                                            ? 'Preparing picture…'
                                            : form.progress
                                              ? 'Uploading…'
                                              : 'Saving…'
                                    }
                                    disabled={
                                        form.processing || isDrawingThumbnail
                                    }
                                    data-test="save-product-button"
                                >
                                    Save as draft
                                </SiteButton>
                                <SiteButton
                                    type={canPublish ? 'submit' : 'button'}
                                    scale="lg"
                                    data-intent="publish"
                                    onClick={
                                        canPublish ? undefined : showMissing
                                    }
                                    aria-disabled={!canPublish || undefined}
                                    aria-describedby={
                                        canPublish
                                            ? undefined
                                            : 'publish-missing'
                                    }
                                    isLoading={
                                        intent === 'publish' &&
                                        (form.processing || isDrawingThumbnail)
                                    }
                                    loadingLabel={
                                        isDrawingThumbnail
                                            ? 'Preparing picture…'
                                            : form.progress
                                              ? 'Uploading…'
                                              : 'Publishing…'
                                    }
                                    disabled={
                                        form.processing || isDrawingThumbnail
                                    }
                                    className={cn(
                                        canPublish
                                            ? saveIsUrgent &&
                                                  'shadow-[0_0_0_4px_rgb(180_83_42/0.18)]'
                                            : 'bg-espresso/10 text-umber hover:bg-espresso/15',
                                    )}
                                    data-test="save-and-publish-button"
                                >
                                    <Send
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                    Save &amp; publish
                                </SiteButton>
                            </>
                        )}
                    </div>
                </div>
                {!isLive && !canPublish && (
                    <p
                        id="publish-missing"
                        className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-sm text-umber"
                        data-test="publish-missing"
                    >
                        <span>To publish, still needed:</span>
                        {missing
                            .filter(
                                (part, index, all) =>
                                    all.findIndex(
                                        (other) =>
                                            chipLabel(other) ===
                                            chipLabel(part),
                                    ) === index,
                            )
                            .map((part) => (
                                <button
                                    key={chipLabel(part)}
                                    type="button"
                                    onClick={() => jumpTo(part)}
                                    className="inline-flex h-7 items-center rounded-full bg-brand/[0.08] px-2.5 text-xs font-medium text-brand-strong ring-1 ring-brand/25 transition-colors hover:bg-brand/15"
                                >
                                    {chipLabel(part)}
                                </button>
                            ))}
                    </p>
                )}
            </div>
        </form>
    );
}
