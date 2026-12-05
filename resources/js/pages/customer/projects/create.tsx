import { Head, Link, useForm } from '@inertiajs/react';
import { ArrowLeft, Box, FileCheck2, Ruler, X } from 'lucide-react';
import type { FormEvent } from 'react';
import { useEffect, useMemo, useState } from 'react';
import FileDrop from '@/components/provider/file-drop';
import { SiteButton } from '@/components/site/site-button';
import { TextField } from '@/components/site/site-field';
import PageHeader from '@/components/studio/page-header';
import RoomThumbnail from '@/components/studio/room-thumbnail';
import UploadProgress, { megabytes } from '@/components/studio/upload-progress';
import ModelViewer from '@/components/three/model-viewer';
import type { placeRoom } from '@/lib/three/fit-model';
import { forgetModel } from '@/lib/three/load-model';
import { cn } from '@/lib/utils';
import { dashboard } from '@/routes/customer';
import { store } from '@/routes/customer/projects';

type Source = 'dimensions' | 'upload';

type CreateProjectData = {
    name: string;
    room_source: Source;
    room_length_m: string;
    room_width_m: string;
    room_height_m: string;
    room_model: File | null;
    budget: string;
};

const sources = [
    {
        value: 'dimensions',
        icon: Ruler,
        title: 'Create Room Using Dimensions',
        text: 'Type the length, width and ceiling height. The planner builds the floor, walls and a metre grid.',
    },
    {
        value: 'upload',
        icon: Box,
        title: 'Upload Existing 3D Room Model',
        text: 'Use a .glb or .gltf of your real room. It is kept exactly as modelled.',
    },
] as const;

export default function CreateProject() {
    const form = useForm<CreateProjectData>({
        name: '',
        room_source: 'dimensions',
        room_length_m: '4.5',
        room_width_m: '3.6',
        room_height_m: '2.7',
        room_model: null,
        budget: '',
    });
    const [room, setRoom] = useState<ReturnType<typeof placeRoom> | null>(null);
    const [previewError, setPreviewError] = useState<string | null>(null);

    const isUpload = form.data.room_source === 'upload';
    const length = Number(form.data.room_length_m);
    const width = Number(form.data.room_width_m);
    const canPreview = length >= 1 && width >= 1 && length <= 30 && width <= 30;

    const localUrl = useMemo(
        () =>
            form.data.room_model
                ? URL.createObjectURL(form.data.room_model)
                : null,
        [form.data.room_model],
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

    function chooseRoom(files: File[]) {
        const file = files[0];

        if (!file) {
            return;
        }

        const extension = file.name.split('.').pop()?.toLowerCase() ?? '';

        if (!['glb', 'gltf'].includes(extension)) {
            form.setError(
                'room_model',
                'Only .glb or .gltf files can be uploaded. Export the room as glTF 2.0 and try again.',
            );

            return;
        }

        form.clearErrors('room_model');
        setPreviewError(null);
        setRoom(null);
        form.setData('room_model', file);
    }

    function submit(event: FormEvent) {
        event.preventDefault();

        if (isUpload && previewError) {
            form.setError(
                'room_model',
                'This room model could not be opened. Choose another file.',
            );

            return;
        }

        form.transform((data) =>
            data.room_source === 'upload'
                ? {
                      name: data.name,
                      room_source: data.room_source,
                      room_model: data.room_model,
                      budget: data.budget,
                  }
                : { ...data, room_model: null },
        );
        form.post(store().url);
    }

    return (
        <>
            <Head title="New Design Project" />
            <div className="grid gap-10">
                <PageHeader
                    before={
                        <Link
                            href={dashboard()}
                            className="inline-flex w-fit items-center gap-2 text-sm text-umber hover:text-espresso"
                        >
                            <ArrowLeft className="size-4" aria-hidden="true" />
                            Dashboard
                        </Link>
                    }
                    eyebrow="New room"
                    title="New Design Project"
                    description="Choose how to make the room. Either way you get the same 3D editor, with real-size furniture and fit checks."
                />

                <form
                    onSubmit={submit}
                    noValidate
                    className="grid gap-12 lg:grid-cols-12 lg:gap-10"
                >
                    <div className="grid content-start gap-8 lg:col-span-6">
                        <fieldset className="grid gap-3">
                            <legend className="mb-3 text-sm font-medium">
                                How do you want to make the room?
                            </legend>
                            <div className="grid gap-3 sm:grid-cols-2">
                                {sources.map((source) => {
                                    const isChosen =
                                        form.data.room_source === source.value;

                                    return (
                                        <label
                                            key={source.value}
                                            className={cn(
                                                'grid cursor-pointer content-start gap-2 rounded-[6px] border bg-paper p-5 transition-[border-color,box-shadow] duration-200',
                                                'has-[:focus-visible]:shadow-[0_0_0_3px_rgb(180_83_42/0.18)]',
                                                isChosen
                                                    ? 'border-brand shadow-[inset_0_0_0_1px_var(--color-brand)]'
                                                    : 'border-hairline hover:border-espresso/30',
                                            )}
                                        >
                                            <input
                                                type="radio"
                                                name="room_source"
                                                value={source.value}
                                                checked={isChosen}
                                                onChange={() =>
                                                    form.setData(
                                                        'room_source',
                                                        source.value,
                                                    )
                                                }
                                                className="sr-only"
                                            />
                                            <source.icon
                                                className={cn(
                                                    'size-5',
                                                    isChosen
                                                        ? 'text-brand'
                                                        : 'text-umber',
                                                )}
                                                aria-hidden="true"
                                            />
                                            <span className="font-medium">
                                                {source.title}
                                            </span>
                                            <span className="text-sm text-umber">
                                                {source.text}
                                            </span>
                                        </label>
                                    );
                                })}
                            </div>
                        </fieldset>

                        <TextField
                            id="name"
                            label="Project name"
                            value={form.data.name}
                            onChange={(event) =>
                                form.setData('name', event.target.value)
                            }
                            error={form.errors.name}
                            placeholder="Living room"
                            required
                        />

                        {isUpload ? (
                            <FileDrop
                                label={
                                    form.data.room_model
                                        ? 'Choose a different room model'
                                        : 'Drop your room’s .glb or .gltf file, or browse'
                                }
                                hint="glTF 2.0 · metres or centimetres · .gltf with embedded data"
                                accept=".glb,.gltf,model/gltf-binary,model/gltf+json"
                                disabled={form.processing}
                                error={form.errors.room_model}
                                onFiles={chooseRoom}
                            >
                                {form.data.room_model && (
                                    <p className="flex items-center gap-2 rounded-[6px] bg-brand/[0.08] px-4 py-3 text-sm text-brand-strong">
                                        <FileCheck2
                                            className="size-4 shrink-0"
                                            aria-hidden="true"
                                        />
                                        <span className="truncate">
                                            {form.data.room_model.name}
                                        </span>
                                        <span className="ml-auto shrink-0 tabular-nums">
                                            {megabytes(
                                                form.data.room_model.size,
                                            )}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                form.setData(
                                                    'room_model',
                                                    null,
                                                );
                                                setRoom(null);
                                                setPreviewError(null);
                                            }}
                                            aria-label="Remove chosen room model"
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
                        ) : (
                            <fieldset className="grid gap-3">
                                <legend className="mb-2 text-sm font-medium">
                                    Room size, in metres
                                </legend>
                                <div className="grid grid-cols-3 gap-3">
                                    {(
                                        [
                                            ['room_length_m', 'Length (m)'],
                                            ['room_width_m', 'Width (m)'],
                                            ['room_height_m', 'Height (m)'],
                                        ] as const
                                    ).map(([field, label]) => (
                                        <TextField
                                            key={field}
                                            id={field}
                                            label={label}
                                            type="number"
                                            inputMode="decimal"
                                            step="0.01"
                                            value={form.data[field]}
                                            onChange={(event) =>
                                                form.setData(
                                                    field,
                                                    event.target.value,
                                                )
                                            }
                                            error={form.errors[field]}
                                            required
                                        />
                                    ))}
                                </div>
                            </fieldset>
                        )}

                        <TextField
                            id="budget"
                            label="Budget (RM)"
                            aside={
                                <span className="text-xs text-umber">
                                    Optional
                                </span>
                            }
                            type="number"
                            inputMode="decimal"
                            min={0}
                            step="0.01"
                            value={form.data.budget}
                            onChange={(event) =>
                                form.setData('budget', event.target.value)
                            }
                            error={form.errors.budget}
                            placeholder="5000"
                        />

                        {form.progress && (
                            <UploadProgress
                                percentage={form.progress.percentage ?? 0}
                                bytes={form.data.room_model?.size ?? 0}
                            />
                        )}

                        <SiteButton
                            type="submit"
                            scale="lg"
                            isLoading={form.processing}
                            loadingLabel={
                                form.progress ? 'Uploading…' : 'Creating…'
                            }
                            className="w-full sm:w-fit"
                            data-test="create-project-button"
                        >
                            Create project
                        </SiteButton>
                    </div>

                    <aside
                        aria-label="Preview"
                        className="grid content-start gap-4 lg:col-span-5 lg:col-start-8"
                    >
                        {isUpload ? (
                            localUrl ? (
                                <ModelViewer
                                    url={localUrl}
                                    asRoom
                                    onRoom={setRoom}
                                    onError={setPreviewError}
                                    className="aspect-[4/3] w-full"
                                />
                            ) : (
                                <div className="grid aspect-[4/3] place-items-center rounded-[6px] border border-dashed border-espresso/25 bg-paper p-6 text-center text-sm text-umber">
                                    <span className="grid justify-items-center gap-2">
                                        <Box
                                            className="size-6"
                                            aria-hidden="true"
                                        />
                                        Your room appears here so you can look
                                        around it before creating the project.
                                    </span>
                                </div>
                            )
                        ) : (
                            <div className="aspect-[4/3] rounded-[6px] border border-hairline bg-sand/60 p-6">
                                {canPreview ? (
                                    <RoomThumbnail
                                        length={length}
                                        width={width}
                                        footprints={[]}
                                    />
                                ) : (
                                    <p className="grid size-full place-items-center text-sm text-umber">
                                        Enter a size between 1 and 30 m
                                    </p>
                                )}
                            </div>
                        )}
                        <p className="text-sm text-umber tabular-nums">
                            {isUpload
                                ? room
                                    ? `Measured ${room.size.length.toFixed(2)} × ${room.size.width.toFixed(2)} m, ${room.size.height.toFixed(2)} m high${room.convertedFromCentimetres ? ' (converted from centimetres)' : ''}.`
                                    : 'The room keeps its own shape, walls and materials.'
                                : canPreview
                                  ? `Floor ${(length * width).toFixed(1)} m² · top-down plan, 1 m grid`
                                  : '–'}
                        </p>
                    </aside>
                </form>
            </div>
        </>
    );
}
