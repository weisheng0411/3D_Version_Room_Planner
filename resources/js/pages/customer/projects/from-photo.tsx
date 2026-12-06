import { Head, Link, useForm } from '@inertiajs/react';
import {
    ArrowLeft,
    DoorOpen,
    Pipette,
    Plus,
    Sparkles,
    SquareDashed,
    Trash2,
} from 'lucide-react';
import type { FormEvent, MouseEvent } from 'react';
import { useState } from 'react';
import { SiteButton } from '@/components/site/site-button';
import {
    FieldError,
    SelectField,
    TextField,
} from '@/components/site/site-field';
import { display } from '@/components/site/site-text';
import PageHeader from '@/components/studio/page-header';
import FloorPlanGrid from '@/components/studio/floor-plan-grid';
import RoomPreview from '@/components/studio/room-preview';
import { fitPlan, isConnected } from '@/lib/floor-plan';
import { cn } from '@/lib/utils';
import { create as createProject } from '@/routes/customer/projects';
import { store } from '@/routes/customer/projects/from-photo';
import type { FloorPlan, RoomOpening, RoomStyle, WallStripe } from '@/types';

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
        /** The AI's guess at the room's shape; null for a plain rectangle. */
        floor_plan: FloorPlan | null;
        style: RoomStyle;
    };
};

type Props = {
    draft: Draft;
    floors: { value: RoomStyle['floor']; label: string }[];
};

const walls: { value: RoomOpening['wall']; label: string }[] = [
    { value: 'back', label: 'Far wall (facing the camera)' },
    { value: 'left', label: 'Left wall' },
    { value: 'right', label: 'Right wall' },
    { value: 'front', label: 'Wall behind the camera' },
];

/**
 * The second step of building a room from a photo: the photo was uploaded
 * on the New Design Project page and read by the AI; here the customer
 * checks the size, colours, windows and doors against a live 3D preview.
 */
export default function RoomFromPhoto({ draft, floors }: Props) {
    return (
        <>
            <Head title="Room from photo" />
            <div className="grid gap-10">
                <PageHeader
                    eyebrow="Room planner"
                    title="Room from photo"
                    description="Check what the AI read from your photo. Correct anything that is off; the preview updates as you go."
                    before={
                        <Link
                            href={createProject({
                                query: { source: 'photo' },
                            })}
                            className="inline-flex items-center gap-1.5 text-sm text-umber hover:text-espresso"
                        >
                            <ArrowLeft className="size-4" aria-hidden="true" />
                            Use a different photo
                        </Link>
                    }
                />
                <ReviewStep key={draft.id} draft={draft} floors={floors} />
            </div>
        </>
    );
}

type RoomForm = {
    draft: string;
    name: string;
    room_length_m: string;
    room_width_m: string;
    room_height_m: string;
    wall_colour: string;
    wall_colours: Record<RoomOpening['wall'], string>;
    wall_stripes: WallStripe[];
    floor: RoomStyle['floor'];
    openings: RoomOpening[];
    floor_plan: FloorPlan | null;
};

/** As many stripes as the server keeps. */
const MAX_STRIPES = 8;

/** What a click on the photo picks the colour for: a wall, or a stripe by its number. */
type PickTarget = RoomOpening['wall'] | number;

/** How far around the clicked point the photo is averaged, in screen pixels. */
const SAMPLE_RADIUS = 6;

/**
 * The average colour of the photo around where it was clicked. The photo
 * fills its box like `object-cover`, so the click is mapped back to the
 * photo's own pixels first. A small area is averaged, so one dark speck or
 * bright highlight does not decide the colour.
 */
function colourAt(event: MouseEvent<HTMLImageElement>): string | null {
    const image = event.currentTarget;
    const box = image.getBoundingClientRect();
    const scale = Math.max(
        box.width / image.naturalWidth,
        box.height / image.naturalHeight,
    );
    const left = (box.width - image.naturalWidth * scale) / 2;
    const top = (box.height - image.naturalHeight * scale) / 2;
    const x = (event.clientX - box.left - left) / scale;
    const y = (event.clientY - box.top - top) / scale;
    const radius = Math.max(1, Math.round(SAMPLE_RADIUS / scale));
    const size = radius * 2 + 1;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext('2d', { willReadFrequently: true });

    if (!context) {
        return null;
    }

    context.drawImage(
        image,
        Math.round(x) - radius,
        Math.round(y) - radius,
        size,
        size,
        0,
        0,
        size,
        size,
    );

    let pixels: Uint8ClampedArray;

    try {
        pixels = context.getImageData(0, 0, size, size).data;
    } catch {
        return null;
    }

    const sum = [0, 0, 0];
    let count = 0;

    for (let index = 0; index < pixels.length; index += 4) {
        if (pixels[index + 3] > 0) {
            sum[0] += pixels[index];
            sum[1] += pixels[index + 1];
            sum[2] += pixels[index + 2];
            count++;
        }
    }

    if (count === 0) {
        return null;
    }

    return `#${sum
        .map((total) =>
            Math.round(total / count)
                .toString(16)
                .padStart(2, '0'),
        )
        .join('')}`;
}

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
        wall_colours: analysis.style.wall_colours ?? {
            back: analysis.style.wall_colour,
            left: analysis.style.wall_colour,
            right: analysis.style.wall_colour,
            front: analysis.style.wall_colour,
        },
        wall_stripes: analysis.style.wall_stripes ?? [],
        floor: analysis.style.floor,
        openings: analysis.style.openings,
        floor_plan: analysis.floor_plan ?? null,
    });
    const length = Number(form.data.room_length_m) || 0;
    const width = Number(form.data.room_width_m) || 0;
    const height = Number(form.data.room_height_m) || 0;
    const errors = form.errors as Record<string, string | undefined>;
    const hasSize = length >= 1 && width >= 1 && length <= 30 && width <= 30;
    const planJoinsUp =
        !hasSize ||
        form.data.floor_plan === null ||
        isConnected(fitPlan(form.data.floor_plan, length, width));
    // The wall whose colour is being picked from the photo, if any.
    const [picking, setPicking] = useState<PickTarget | null>(null);

    function setWallColour(wall: RoomOpening['wall'], colour: string) {
        form.setData((data) => ({
            ...data,
            wall_colours: { ...data.wall_colours, [wall]: colour },
            // The far wall is the main colour of the room.
            wall_colour: wall === 'back' ? colour : data.wall_colour,
        }));
    }

    function pickFromPhoto(event: MouseEvent<HTMLImageElement>) {
        // Stripe 1 is number 0, so check for null rather than falsy.
        if (picking === null) {
            return;
        }

        const colour = colourAt(event);

        if (colour === null) {
            // Leave picking on, so the customer can click again.
            return;
        } else if (typeof picking === 'number') {
            updateStripe(picking, { colour });
        } else {
            setWallColour(picking, colour);
        }

        setPicking(null);
    }

    function updateStripe(index: number, change: Partial<WallStripe>) {
        form.setData((data) => ({
            ...data,
            wall_stripes: data.wall_stripes.map((stripe, current) =>
                current === index ? { ...stripe, ...change } : stripe,
            ),
        }));
    }

    function addStripe() {
        form.setData('wall_stripes', [
            ...form.data.wall_stripes,
            {
                wall: 'back',
                colour: '#e0a030',
                offset: 0,
                height: Math.round((height / 2) * 100) / 100,
                angle: 30,
                thickness: 0.2,
            },
        ]);
    }

    function removeStripe(index: number) {
        setPicking(null);
        form.setData(
            'wall_stripes',
            form.data.wall_stripes.filter((_, current) => current !== index),
        );
    }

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
                            onClick={pickFromPhoto}
                            className={cn(
                                'aspect-[4/3] w-full rounded-[6px] object-cover ring-1 ring-hairline',
                                picking !== null &&
                                    'cursor-crosshair ring-2 ring-brand',
                            )}
                            data-test="room-photo"
                        />
                        <figcaption
                            className={cn(
                                'text-xs',
                                picking
                                    ? 'font-medium text-brand'
                                    : 'text-umber',
                            )}
                            aria-live="polite"
                        >
                            {picking === null
                                ? 'Your photo'
                                : typeof picking === 'number'
                                  ? `Click stripe ${picking + 1} in your photo`
                                  : `Click the ${walls.find((wall) => wall.value === picking)?.label.toLowerCase()} in your photo`}
                        </figcaption>
                    </figure>
                    <figure className="grid gap-1.5">
                        <RoomPreview
                            length={length}
                            width={width}
                            height={height}
                            style={{
                                wall_colour: form.data.wall_colour,
                                wall_colours: form.data.wall_colours,
                                wall_stripes: form.data.wall_stripes,
                                floor: form.data.floor,
                                openings: form.data.openings,
                            }}
                            plan={form.data.floor_plan}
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

                {hasSize && (
                    <section className="grid gap-2">
                        <FloorPlanGrid
                            length={length}
                            width={width}
                            value={form.data.floor_plan}
                            onChange={(plan) =>
                                form.setData('floor_plan', plan)
                            }
                            error={errors.floor_plan}
                        />
                        {analysis.floor_plan && (
                            <p className="text-xs text-umber">
                                The AI thinks one corner of the room is cut out.
                                Check it against your room.
                            </p>
                        )}
                    </section>
                )}

                <section className="grid gap-3" aria-labelledby="look-heading">
                    <h2 id="look-heading" className={cn(display, 'text-2xl')}>
                        Walls and floor
                    </h2>
                    <p className="text-sm text-umber">
                        Walls are often painted differently. Pick each
                        wall&rsquo;s colour straight from your photo, or choose
                        it yourself.
                    </p>
                    <ul className="grid gap-2">
                        {walls.map((wall) => (
                            <li
                                key={wall.value}
                                className="flex items-center gap-3"
                            >
                                <input
                                    id={`wall_colours_${wall.value}`}
                                    type="color"
                                    value={form.data.wall_colours[wall.value]}
                                    onChange={(event) =>
                                        setWallColour(
                                            wall.value,
                                            event.target.value,
                                        )
                                    }
                                    className="size-11 shrink-0 cursor-pointer rounded-[6px] border border-hairline bg-paper p-1"
                                />
                                <label
                                    htmlFor={`wall_colours_${wall.value}`}
                                    className="grid min-w-0 flex-1 text-sm"
                                >
                                    <span className="font-medium text-espresso">
                                        {wall.label}
                                    </span>
                                    <span className="font-mono text-xs text-umber uppercase">
                                        {form.data.wall_colours[wall.value]}
                                    </span>
                                </label>
                                <button
                                    type="button"
                                    aria-pressed={picking === wall.value}
                                    onClick={() =>
                                        setPicking((current) =>
                                            current === wall.value
                                                ? null
                                                : wall.value,
                                        )
                                    }
                                    className={cn(
                                        'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-brand/50 focus-visible:outline-none',
                                        picking === wall.value
                                            ? 'bg-brand text-paper'
                                            : 'bg-paper text-espresso ring-1 ring-hairline ring-inset hover:bg-espresso/[0.06]',
                                    )}
                                    data-test={`pick-${wall.value}`}
                                >
                                    <Pipette
                                        className="size-3.5"
                                        aria-hidden="true"
                                    />
                                    {picking === wall.value
                                        ? 'Click the photo'
                                        : 'Pick from photo'}
                                </button>
                            </li>
                        ))}
                    </ul>
                    <FieldError
                        id="wall_colour-error"
                        message={
                            form.errors.wall_colour ??
                            walls
                                .map(
                                    (wall) =>
                                        errors[`wall_colours.${wall.value}`],
                                )
                                .find(Boolean)
                        }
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
                    aria-labelledby="stripes-heading"
                >
                    <div className="flex flex-wrap items-end justify-between gap-3">
                        <h2
                            id="stripes-heading"
                            className={cn(display, 'text-2xl')}
                        >
                            Stripes on the walls
                        </h2>
                        <SiteButton
                            variant="outline"
                            onClick={addStripe}
                            disabled={
                                form.data.wall_stripes.length >= MAX_STRIPES
                            }
                        >
                            <Plus className="size-4" aria-hidden="true" />
                            Stripe
                        </SiteButton>
                    </div>
                    {form.data.wall_stripes.length === 0 ? (
                        <p className="text-sm text-umber">
                            Plain walls. If your walls have painted stripes or
                            bands, add them here and line them up with the
                            photo.
                        </p>
                    ) : (
                        <ul className="grid gap-3">
                            {form.data.wall_stripes.map((stripe, index) => (
                                <StripeRow
                                    key={index}
                                    index={index}
                                    stripe={stripe}
                                    wallLength={
                                        ['back', 'front'].includes(stripe.wall)
                                            ? length
                                            : width
                                    }
                                    roomHeight={height}
                                    isPicking={picking === index}
                                    error={
                                        Object.entries(errors).find(([field]) =>
                                            field.startsWith(
                                                `wall_stripes.${index}.`,
                                            ),
                                        )?.[1]
                                    }
                                    onChange={(change) =>
                                        updateStripe(index, change)
                                    }
                                    onPick={() =>
                                        setPicking((current) =>
                                            current === index ? null : index,
                                        )
                                    }
                                    onRemove={() => removeStripe(index)}
                                />
                            ))}
                        </ul>
                    )}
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
                    disabled={!planJoinsUp}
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

function StripeRow({
    index,
    stripe,
    wallLength,
    roomHeight,
    isPicking,
    error,
    onChange,
    onPick,
    onRemove,
}: {
    index: number;
    stripe: WallStripe;
    wallLength: number;
    roomHeight: number;
    isPicking: boolean;
    error?: string;
    onChange: (change: Partial<WallStripe>) => void;
    onPick: () => void;
    onRemove: () => void;
}) {
    const id = `stripe-${index}`;
    const reach = Math.max(0, wallLength / 2);
    const sliders: {
        field: 'offset' | 'height' | 'angle' | 'thickness';
        label: string;
        min: number;
        max: number;
        step: number;
        shown: string;
    }[] = [
        {
            field: 'offset',
            label: 'Position along the wall',
            min: -reach,
            max: reach,
            step: 0.05,
            shown: `${stripe.offset.toFixed(2)} m`,
        },
        {
            field: 'height',
            label: 'Height',
            min: 0,
            max: roomHeight,
            step: 0.05,
            shown: `${stripe.height.toFixed(2)} m`,
        },
        {
            field: 'angle',
            label: 'Tilt',
            min: -90,
            max: 90,
            step: 1,
            shown: `${Math.round(stripe.angle)}°`,
        },
        {
            field: 'thickness',
            label: 'Width',
            min: 0.02,
            max: 1,
            step: 0.01,
            shown: `${Math.round(stripe.thickness * 100)} cm`,
        },
    ];

    return (
        <li className="grid gap-3 rounded-[6px] border border-hairline bg-paper p-4">
            <div className="flex items-center justify-between gap-3">
                <p className="flex items-center gap-2 font-medium">
                    <span
                        className="size-4 rounded-full ring-1 ring-hairline"
                        style={{ backgroundColor: stripe.colour }}
                        aria-hidden="true"
                    />
                    Stripe {index + 1}
                </p>
                <button
                    type="button"
                    onClick={onRemove}
                    className="grid size-9 place-items-center rounded-[6px] text-umber hover:bg-espresso/[0.06] hover:text-espresso"
                    aria-label={`Remove stripe ${index + 1}`}
                >
                    <Trash2 className="size-4" aria-hidden="true" />
                </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
                <SelectField
                    id={`${id}-wall`}
                    label="On the"
                    value={stripe.wall}
                    onChange={(event) =>
                        onChange({
                            wall: event.target.value as WallStripe['wall'],
                            offset: 0,
                        })
                    }
                    options={walls}
                />
                <div className="grid gap-1.5 text-sm">
                    <label
                        htmlFor={`${id}-colour`}
                        className="font-medium text-espresso"
                    >
                        Colour
                    </label>
                    <div className="flex items-center gap-2">
                        <input
                            id={`${id}-colour`}
                            type="color"
                            value={stripe.colour}
                            onChange={(event) =>
                                onChange({ colour: event.target.value })
                            }
                            className="size-11 shrink-0 cursor-pointer rounded-[6px] border border-hairline bg-paper p-1"
                        />
                        <button
                            type="button"
                            aria-pressed={isPicking}
                            onClick={onPick}
                            className={cn(
                                'inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-brand/50 focus-visible:outline-none',
                                isPicking
                                    ? 'bg-brand text-paper'
                                    : 'bg-paper text-espresso ring-1 ring-hairline ring-inset hover:bg-espresso/[0.06]',
                            )}
                            data-test={`pick-stripe-${index}`}
                        >
                            <Pipette className="size-3.5" aria-hidden="true" />
                            {isPicking ? 'Click the photo' : 'Pick from photo'}
                        </button>
                    </div>
                </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
                {sliders.map((slider) => (
                    <label
                        key={slider.field}
                        className="grid gap-1.5 text-sm"
                        htmlFor={`${id}-${slider.field}`}
                    >
                        <span className="flex justify-between gap-2">
                            <span className="font-medium text-espresso">
                                {slider.label}
                            </span>
                            <span className="text-umber tabular-nums">
                                {slider.shown}
                            </span>
                        </span>
                        <input
                            id={`${id}-${slider.field}`}
                            type="range"
                            min={slider.min}
                            max={slider.max}
                            step={slider.step}
                            value={stripe[slider.field]}
                            onChange={(event) =>
                                onChange({
                                    [slider.field]: Number(event.target.value),
                                })
                            }
                            className="accent-brand"
                        />
                    </label>
                ))}
            </div>
            <FieldError id={`${id}-error`} message={error} />
        </li>
    );
}
