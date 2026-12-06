import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { ArrowLeft, Camera, Ruler, Sparkles } from 'lucide-react';
import type { FormEvent } from 'react';
import { useEffect, useMemo } from 'react';
import FileDrop from '@/components/provider/file-drop';
import { SiteButton } from '@/components/site/site-button';
import { FieldError, TextField } from '@/components/site/site-field';
import BudgetPicker from '@/components/studio/budget-picker';
import PageHeader from '@/components/studio/page-header';
import FloorPlanGrid from '@/components/studio/floor-plan-grid';
import { fitPlan, isConnected } from '@/lib/floor-plan';
import { cn } from '@/lib/utils';
import { dashboard } from '@/routes/customer';
import { store } from '@/routes/customer/projects';
import { analyse } from '@/routes/customer/projects/from-photo';
import type { FloorPlan } from '@/types';

type Source = 'dimensions' | 'photo';

type CreateProjectData = {
    name: string;
    room_source: Source;
    room_length_m: string;
    room_width_m: string;
    room_height_m: string;
    photo: File | null;
    budget_range: string;
    floor_plan: FloorPlan | null;
};

type Props = {
    budgets: Array<{ value: string; label: string }>;
};

const sources = [
    {
        value: 'dimensions',
        icon: Ruler,
        title: 'Create Room Using Dimensions',
        text: 'Type the length, width and ceiling height. The planner builds the floor, walls and a metre grid.',
    },
    {
        value: 'photo',
        icon: Camera,
        title: 'Create Room from a Photo',
        text: 'Upload a photo of your room. The AI reads its size, wall colour, floor, windows and doors, and you check them.',
    },
] as const;

export default function CreateProject({ budgets }: Props) {
    const { url } = usePage();
    const startsFromPhoto =
        new URLSearchParams(url.split('?')[1] ?? '').get('source') === 'photo';
    const form = useForm<CreateProjectData>({
        name: '',
        room_source: startsFromPhoto ? 'photo' : 'dimensions',
        room_length_m: '4.5',
        room_width_m: '3.6',
        room_height_m: '2.7',
        photo: null,
        budget_range: '',
        floor_plan: null,
    });

    const isPhoto = form.data.room_source === 'photo';
    const length = Number(form.data.room_length_m);
    const width = Number(form.data.room_width_m);
    const canPreview = length >= 1 && width >= 1 && length <= 30 && width <= 30;
    const planJoinsUp =
        !canPreview ||
        form.data.floor_plan === null ||
        isConnected(fitPlan(form.data.floor_plan, length, width));

    const photoUrl = useMemo(
        () => (form.data.photo ? URL.createObjectURL(form.data.photo) : null),
        [form.data.photo],
    );

    useEffect(
        () => () => {
            if (photoUrl) {
                URL.revokeObjectURL(photoUrl);
            }
        },
        [photoUrl],
    );

    function choosePhoto(files: File[]) {
        const photo = files[0];

        if (photo) {
            form.clearErrors('photo');
            form.setData('photo', photo);
        }
    }

    /**
     * A room from dimensions is created straight away. A photo is read by
     * the AI first; the customer then checks the room before it is made.
     */
    function submit(event: FormEvent) {
        event.preventDefault();

        if (isPhoto) {
            form.transform((data) => ({
                name: data.name,
                photo: data.photo,
                budget_range: data.budget_range || null,
            }));
            form.post(analyse.url());

            return;
        }

        form.transform((data) => ({
            name: data.name,
            room_source: data.room_source,
            room_length_m: data.room_length_m,
            room_width_m: data.room_width_m,
            room_height_m: data.room_height_m,
            budget_range: data.budget_range || null,
            floor_plan: data.floor_plan,
        }));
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

                        {isPhoto ? (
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
                                onFiles={choosePhoto}
                            />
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

                        <div className="grid gap-2">
                            <label
                                htmlFor="budget_range"
                                className="text-sm font-medium text-espresso"
                            >
                                Budget
                            </label>
                            <BudgetPicker
                                id="budget_range"
                                value={form.data.budget_range}
                                options={budgets}
                                onChange={(value) =>
                                    form.setData('budget_range', value)
                                }
                                placeholder="Choose a budget (optional)"
                                invalid={Boolean(form.errors.budget_range)}
                                className="h-12 px-4 text-base sm:text-[15px]"
                            />
                            <FieldError
                                id="budget_range-error"
                                message={form.errors.budget_range}
                            />
                        </div>

                        <SiteButton
                            type="submit"
                            scale="lg"
                            isLoading={form.processing}
                            loadingLabel={
                                isPhoto ? 'Reading your photo…' : 'Creating…'
                            }
                            disabled={isPhoto ? !form.data.photo : !planJoinsUp}
                            className="w-full sm:w-fit"
                            data-test="create-project-button"
                        >
                            {isPhoto && (
                                <Sparkles
                                    className="size-4"
                                    aria-hidden="true"
                                />
                            )}
                            {isPhoto ? 'Read my photo' : 'Create project'}
                        </SiteButton>
                    </div>

                    <aside
                        aria-label={isPhoto ? 'Preview' : 'Room shape'}
                        className="grid content-start gap-4 lg:col-span-5 lg:col-start-8"
                    >
                        {isPhoto ? (
                            photoUrl ? (
                                <img
                                    src={photoUrl}
                                    alt="Your room photo"
                                    className="aspect-[4/3] w-full rounded-[6px] object-cover ring-1 ring-hairline"
                                />
                            ) : (
                                <div className="grid aspect-[4/3] place-items-center rounded-[6px] border border-dashed border-espresso/25 bg-paper p-6 text-center text-sm text-umber">
                                    <span className="grid justify-items-center gap-2">
                                        <Camera
                                            className="size-6"
                                            aria-hidden="true"
                                        />
                                        Your photo appears here.
                                    </span>
                                </div>
                            )
                        ) : canPreview ? (
                            <FloorPlanGrid
                                length={length}
                                width={width}
                                value={form.data.floor_plan}
                                onChange={(plan) =>
                                    form.setData('floor_plan', plan)
                                }
                                error={form.errors.floor_plan}
                            />
                        ) : (
                            <div className="grid aspect-[4/3] place-items-center rounded-[6px] border border-hairline bg-sand/60 p-6 text-sm text-umber">
                                Enter a size between 1 and 30 m
                            </div>
                        )}
                        {isPhoto ? (
                            <ul className="grid gap-1 text-sm text-umber">
                                <li>
                                    • Stand in a doorway or corner, facing the
                                    far wall.
                                </li>
                                <li>
                                    • Show the floor, both side walls and the
                                    ceiling line.
                                </li>
                                <li>
                                    • Use daylight, so wall colours come out
                                    true.
                                </li>
                            </ul>
                        ) : null}
                    </aside>
                </form>
            </div>
        </>
    );
}
