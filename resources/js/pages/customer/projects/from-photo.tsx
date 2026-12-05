import { Head, Link, useForm } from '@inertiajs/react';
import {
    ArrowLeft,
    Camera,
    DoorOpen,
    Plus,
    Sparkles,
    SquareDashed,
    Trash2,
} from 'lucide-react';
import type { FormEvent } from 'react';
import { useEffect, useState } from 'react';
import FileDrop from '@/components/provider/file-drop';
import { SiteButton } from '@/components/site/site-button';
import {
    FieldError,
    SelectField,
    TextField,
} from '@/components/site/site-field';
import { display } from '@/components/site/site-text';
import PageHeader from '@/components/studio/page-header';
import RoomPreview from '@/components/studio/room-preview';
import { cn } from '@/lib/utils';
import { index as projectsIndex } from '@/routes/customer/projects';
import { analyse, create, store } from '@/routes/customer/projects/from-photo';
import type { RoomOpening, RoomStyle } from '@/types';

type Draft = {
    id: string;
    name: string;
    photo_url: string;
    analysis: {
        room_type: string;
        summary: string;
        length: number;
        width: number;
        height: number;
        style: RoomStyle;
    };
};

type Props = {
    draft: Draft | null;
    floors: { value: RoomStyle['floor']; label: string }[];
};

const walls: { value: RoomOpening['wall']; label: string }[] = [
    { value: 'back', label: 'Far wall (facing the camera)' },
    { value: 'left', label: 'Left wall' },
    { value: 'right', label: 'Right wall' },
    { value: 'front', label: 'Wall behind the camera' },
];

/**
 * Build a room from a photo: upload it, let the AI read the room, then
 * check the size, colours, windows and doors against a live 3D preview.
 */
export default function RoomFromPhoto({ draft, floors }: Props) {
    return (
        <>
            <Head title="Room from photo" />
            <div className="grid gap-10">
                <PageHeader
                    eyebrow="Room planner"
                    title="Room from photo"
                    description={
                        draft
                            ? 'Check what the AI read from your photo. Correct anything that is off; the preview updates as you go.'
                            : 'Upload a photo of your room. The AI reads its size, wall colour, floor, windows and doors, and you check them before the room is built.'
                    }
                    before={
                        <Link
                            href={draft ? create() : projectsIndex()}
                            className="inline-flex items-center gap-1.5 text-sm text-umber hover:text-espresso"
                        >
                            <ArrowLeft className="size-4" aria-hidden="true" />
                            {draft
                                ? 'Use a different photo'
                                : 'My Design Projects'}
                        </Link>
                    }
                />
                {draft ? (
                    <ReviewStep key={draft.id} draft={draft} floors={floors} />
                ) : (
                    <UploadStep />
                )}
            </div>
        </>
    );
}

function UploadStep() {
    const form = useForm<{ name: string; photo: File | null }>({
        name: '',
        photo: null,
    });
    const [preview, setPreview] = useState<string | null>(null);

    useEffect(
        () => () => {
            if (preview) {
                URL.revokeObjectURL(preview);
            }
        },
        [preview],
    );

    function choose(files: File[]) {
        const photo = files[0];

        if (photo) {
            form.setData('photo', photo);
            setPreview(URL.createObjectURL(photo));
        }
    }

    function submit(event: FormEvent) {
        event.preventDefault();
        form.post(analyse.url());
    }

    return (
        <form
            onSubmit={submit}
            noValidate
            className="grid gap-8 lg:grid-cols-12"
        >
            <div className="grid content-start gap-4 lg:col-span-7">
                <FileDrop
                    label={
                        form.data.photo
                            ? 'Choose a different photo'
                            : 'Drop a photo of your room, or browse'
                    }
                    hint="JPG, PNG or WebP · up to 10 MB"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={form.processing}
                    error={form.errors.photo}
                    onFiles={choose}
                >
                    {preview && (
                        <img
                            src={preview}
                            alt="Your room photo"
                            className="max-h-80 w-full rounded-[6px] object-contain"
                        />
                    )}
                </FileDrop>
            </div>

            <div className="grid content-start gap-6 lg:col-span-5">
                <TextField
                    id="name"
                    label="Project name"
                    value={form.data.name}
                    onChange={(event) =>
                        form.setData('name', event.target.value)
                    }
                    error={form.errors.name}
                    placeholder="My bedroom"
                    required
                />
                <SiteButton
                    type="submit"
                    scale="lg"
                    className="w-fit"
                    isLoading={form.processing}
                    loadingLabel="Reading your photo…"
                    disabled={!form.data.photo || !form.data.name}
                >
                    <Sparkles className="size-5" aria-hidden="true" />
                    Read my photo
                </SiteButton>
                <div className="grid gap-2 rounded-[6px] border border-hairline bg-paper p-5 text-sm text-umber">
                    <p className="flex items-center gap-2 font-medium text-espresso">
                        <Camera className="size-4" aria-hidden="true" />
                        For the best result
                    </p>
                    <ul className="grid gap-1">
                        <li>
                            • Stand in a doorway or corner, facing the far wall.
                        </li>
                        <li>
                            • Show the floor, both side walls and the ceiling
                            line.
                        </li>
                        <li>• Use daylight, so wall colours come out true.</li>
                    </ul>
                </div>
            </div>
        </form>
    );
}

type RoomForm = {
    draft: string;
    name: string;
    room_length_m: string;
    room_width_m: string;
    room_height_m: string;
    wall_colour: string;
    floor: RoomStyle['floor'];
    openings: RoomOpening[];
};

function ReviewStep({
    draft,
    floors,
}: {
    draft: Draft;
    floors: Props['floors'];
}) {
    const { analysis } = draft;
    const form = useForm<RoomForm>({
        draft: draft.id,
        name: draft.name,
        room_length_m: String(analysis.length),
        room_width_m: String(analysis.width),
        room_height_m: String(analysis.height),
        wall_colour: analysis.style.wall_colour,
        floor: analysis.style.floor,
        openings: analysis.style.openings,
    });
    const length = Number(form.data.room_length_m) || 0;
    const width = Number(form.data.room_width_m) || 0;
    const height = Number(form.data.room_height_m) || 0;
    const errors = form.errors as Record<string, string | undefined>;

    function updateOpening(index: number, change: Partial<RoomOpening>) {
        form.setData(
            'openings',
            form.data.openings.map((opening, current) =>
                current === index ? fit({ ...opening, ...change }) : opening,
            ),
        );
    }

    /** Keep an opening inside its wall when the wall or its width changes. */
    function fit(opening: RoomOpening): RoomOpening {
        const wallLength = ['back', 'front'].includes(opening.wall)
            ? length
            : width;
        const reach = Math.max(0, wallLength / 2 - opening.width / 2 - 0.05);

        return {
            ...opening,
            offset: Math.max(-reach, Math.min(reach, opening.offset)),
        };
    }

    function addOpening(type: RoomOpening['type']) {
        form.setData('openings', [
            ...form.data.openings,
            type === 'door'
                ? {
                      type,
                      wall: 'left',
                      offset: 0,
                      width: 0.9,
                      height: 2.1,
                      bottom: 0,
                  }
                : {
                      type,
                      wall: 'back',
                      offset: 0,
                      width: 1.2,
                      height: 1.2,
                      bottom: 0.9,
                  },
        ]);
    }

    function submit(event: FormEvent) {
        event.preventDefault();
        form.post(store.url());
    }

    return (
        <form
            onSubmit={submit}
            noValidate
            className="grid gap-8 lg:grid-cols-12"
        >
            <div className="grid content-start gap-4 lg:sticky lg:top-24 lg:col-span-6 lg:self-start">
                <div className="grid grid-cols-2 gap-3">
                    <figure className="grid gap-1.5">
                        <img
                            src={draft.photo_url}
                            alt="Your room photo"
                            className="aspect-[4/3] w-full rounded-[6px] object-cover ring-1 ring-hairline"
                        />
                        <figcaption className="text-xs text-umber">
                            Your photo
                        </figcaption>
                    </figure>
                    <figure className="grid gap-1.5">
                        <RoomPreview
                            length={length}
                            width={width}
                            height={height}
                            style={{
                                wall_colour: form.data.wall_colour,
                                floor: form.data.floor,
                                openings: form.data.openings,
                            }}
                            className="aspect-[4/3] w-full"
                        />
                        <figcaption className="text-xs text-umber">
                            Your 3D room · drag to look around
                        </figcaption>
                    </figure>
                </div>
                {analysis.summary && (
                    <p className="flex gap-2 rounded-[6px] bg-paper p-4 text-sm text-umber ring-1 ring-hairline ring-inset">
                        <Sparkles
                            className="mt-0.5 size-4 shrink-0 text-brand"
                            aria-hidden="true"
                        />
                        {analysis.summary}
                    </p>
                )}
            </div>

            <div className="grid content-start gap-8 lg:col-span-6">
                <TextField
                    id="name"
                    label="Project name"
                    value={form.data.name}
                    onChange={(event) =>
                        form.setData('name', event.target.value)
                    }
                    error={form.errors.name}
                    required
                />

                <section className="grid gap-3" aria-labelledby="size-heading">
                    <div className="grid gap-1">
                        <h2
                            id="size-heading"
                            className={cn(display, 'text-2xl')}
                        >
                            Room size
                        </h2>
                        <p className="text-sm text-umber">
                            The AI estimated these from the photo. Measure the
                            room if you can: furniture is placed by these
                            numbers.
                        </p>
                    </div>
                    <div className="grid grid-cols-3 gap-3">
                        {(
                            [
                                [
                                    'room_length_m',
                                    'Length (m)',
                                    'Along the far wall',
                                ],
                                [
                                    'room_width_m',
                                    'Width (m)',
                                    'Camera to far wall',
                                ],
                                [
                                    'room_height_m',
                                    'Height (m)',
                                    'Floor to ceiling',
                                ],
                            ] as const
                        ).map(([field, label, hint]) => (
                            <div key={field} className="grid gap-1">
                                <TextField
                                    id={field}
                                    label={label}
                                    type="number"
                                    inputMode="decimal"
                                    min={1}
                                    step="0.1"
                                    value={form.data[field]}
                                    onChange={(event) =>
                                        form.setData(field, event.target.value)
                                    }
                                    error={form.errors[field]}
                                    required
                                />
                                <span className="text-xs text-umber">
                                    {hint}
                                </span>
                            </div>
                        ))}
                    </div>
                </section>

                <section className="grid gap-3" aria-labelledby="look-heading">
                    <h2 id="look-heading" className={cn(display, 'text-2xl')}>
                        Walls and floor
                    </h2>
                    <div className="flex items-center gap-3">
                        <input
                            id="wall_colour"
                            type="color"
                            value={form.data.wall_colour}
                            onChange={(event) =>
                                form.setData('wall_colour', event.target.value)
                            }
                            className="size-12 cursor-pointer rounded-[6px] border border-hairline bg-paper p-1"
                        />
                        <label htmlFor="wall_colour" className="grid text-sm">
                            <span className="font-medium text-espresso">
                                Wall colour
                            </span>
                            <span className="font-mono text-xs text-umber uppercase">
                                {form.data.wall_colour}
                            </span>
                        </label>
                    </div>
                    <FieldError
                        id="wall_colour-error"
                        message={form.errors.wall_colour}
                    />
                    <fieldset className="grid gap-2">
                        <legend className="mb-2 text-sm font-medium text-espresso">
                            Floor
                        </legend>
                        <div className="flex flex-wrap gap-2">
                            {floors.map((floor) => {
                                const isChosen =
                                    form.data.floor === floor.value;

                                return (
                                    <button
                                        key={floor.value}
                                        type="button"
                                        aria-pressed={isChosen}
                                        onClick={() =>
                                            form.setData('floor', floor.value)
                                        }
                                        className={cn(
                                            'h-10 rounded-full px-4 text-sm transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-brand/50 focus-visible:outline-none',
                                            isChosen
                                                ? 'bg-espresso text-paper'
                                                : 'bg-paper text-espresso ring-1 ring-hairline ring-inset hover:bg-espresso/[0.06]',
                                        )}
                                    >
                                        {floor.label}
                                    </button>
                                );
                            })}
                        </div>
                    </fieldset>
                </section>

                <section
                    className="grid gap-3"
                    aria-labelledby="openings-heading"
                >
                    <div className="flex flex-wrap items-end justify-between gap-3">
                        <h2
                            id="openings-heading"
                            className={cn(display, 'text-2xl')}
                        >
                            Windows and doors
                        </h2>
                        <div className="flex gap-2">
                            <SiteButton
                                variant="outline"
                                onClick={() => addOpening('window')}
                                disabled={form.data.openings.length >= 8}
                            >
                                <Plus className="size-4" aria-hidden="true" />
                                Window
                            </SiteButton>
                            <SiteButton
                                variant="outline"
                                onClick={() => addOpening('door')}
                                disabled={form.data.openings.length >= 8}
                            >
                                <Plus className="size-4" aria-hidden="true" />
                                Door
                            </SiteButton>
                        </div>
                    </div>
                    {form.data.openings.length === 0 ? (
                        <p className="text-sm text-umber">
                            No windows or doors. Add the ones your room has, so
                            the AI keeps furniture out of doorways.
                        </p>
                    ) : (
                        <ul className="grid gap-3">
                            {form.data.openings.map((opening, index) => (
                                <OpeningRow
                                    key={index}
                                    index={index}
                                    opening={opening}
                                    wallLength={
                                        ['back', 'front'].includes(opening.wall)
                                            ? length
                                            : width
                                    }
                                    error={
                                        Object.entries(errors).find(([field]) =>
                                            field.startsWith(
                                                `openings.${index}.`,
                                            ),
                                        )?.[1]
                                    }
                                    onChange={(change) =>
                                        updateOpening(index, change)
                                    }
                                    onRemove={() =>
                                        form.setData(
                                            'openings',
                                            form.data.openings.filter(
                                                (_, current) =>
                                                    current !== index,
                                            ),
                                        )
                                    }
                                />
                            ))}
                        </ul>
                    )}
                </section>

                <FieldError id="draft-error" message={errors.draft} />
                <SiteButton
                    type="submit"
                    scale="lg"
                    className="w-fit"
                    isLoading={form.processing}
                    loadingLabel="Building your room…"
                >
                    Create my room
                </SiteButton>
            </div>
        </form>
    );
}

function OpeningRow({
    index,
    opening,
    wallLength,
    error,
    onChange,
    onRemove,
}: {
    index: number;
    opening: RoomOpening;
    wallLength: number;
    error?: string;
    onChange: (change: Partial<RoomOpening>) => void;
    onRemove: () => void;
}) {
    const isDoor = opening.type === 'door';
    const reach = Math.max(0, wallLength / 2 - opening.width / 2 - 0.05);
    const Icon = isDoor ? DoorOpen : SquareDashed;
    const id = `opening-${index}`;

    return (
        <li className="grid gap-3 rounded-[6px] border border-hairline bg-paper p-4">
            <div className="flex items-center justify-between gap-3">
                <p className="flex items-center gap-2 font-medium">
                    <Icon className="size-4 text-umber" aria-hidden="true" />
                    {isDoor ? 'Door' : 'Window'} {index + 1}
                </p>
                <button
                    type="button"
                    onClick={onRemove}
                    className="grid size-9 place-items-center rounded-[6px] text-umber hover:bg-espresso/[0.06] hover:text-espresso"
                    aria-label={`Remove ${isDoor ? 'door' : 'window'} ${index + 1}`}
                >
                    <Trash2 className="size-4" aria-hidden="true" />
                </button>
            </div>
            <SelectField
                id={`${id}-wall`}
                label="On the"
                value={opening.wall}
                onChange={(event) =>
                    onChange({
                        wall: event.target.value as RoomOpening['wall'],
                    })
                }
                options={walls}
            />
            <label className="grid gap-1.5 text-sm" htmlFor={`${id}-offset`}>
                <span className="font-medium text-espresso">
                    Position along the wall
                </span>
                <input
                    id={`${id}-offset`}
                    type="range"
                    min={-reach}
                    max={reach}
                    step={0.05}
                    value={opening.offset}
                    onChange={(event) =>
                        onChange({ offset: Number(event.target.value) })
                    }
                    disabled={reach === 0}
                    className="accent-brand"
                />
            </label>
            <div
                className={cn(
                    'grid gap-3',
                    isDoor ? 'grid-cols-2' : 'grid-cols-3',
                )}
            >
                <TextField
                    id={`${id}-width`}
                    label="Width (m)"
                    type="number"
                    inputMode="decimal"
                    step="0.05"
                    min={0.3}
                    value={opening.width}
                    onChange={(event) =>
                        onChange({ width: Number(event.target.value) || 0.3 })
                    }
                />
                <TextField
                    id={`${id}-height`}
                    label="Height (m)"
                    type="number"
                    inputMode="decimal"
                    step="0.05"
                    min={0.3}
                    value={opening.height}
                    onChange={(event) =>
                        onChange({ height: Number(event.target.value) || 0.3 })
                    }
                />
                {!isDoor && (
                    <TextField
                        id={`${id}-bottom`}
                        label="Above floor (m)"
                        type="number"
                        inputMode="decimal"
                        step="0.05"
                        min={0}
                        value={opening.bottom}
                        onChange={(event) =>
                            onChange({
                                bottom: Number(event.target.value) || 0,
                            })
                        }
                    />
                )}
            </div>
            <FieldError id={`${id}-error`} message={error} />
        </li>
    );
}
