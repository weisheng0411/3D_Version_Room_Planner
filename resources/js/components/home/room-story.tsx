import { Link } from '@inertiajs/react';
import type { ReactNode } from 'react';
import { useEffect, useRef } from 'react';
import StoryRoom from '@/components/home/story-room';
import type { StoryStage } from '@/components/home/story-room';
import { cn } from '@/lib/utils';
import { login, register } from '@/routes';

type Chapter = {
    stage: StoryStage;
    label: string;
    title: string;
    body: string;
};

const chapters: Chapter[] = [
    {
        stage: 1,
        label: 'The room you have',
        title: 'Every room starts empty.',
        body: 'Before you buy a single chair, see how everything fits and what it all costs. RoomFit turns your room into a 3D plan you furnish with pieces from local sellers.',
    },
    {
        stage: 2,
        label: 'Photo to 3D',
        title: 'One photo becomes a room you can turn around.',
        body: 'Take a picture of the empty room on your phone. RoomFit reads the walls, the floor and the window, and builds the room in 3D at its real size.',
    },
    {
        stage: 3,
        label: 'Furniture in place',
        title: 'Every piece lands where it will really stand.',
        body: 'Add a bed, a wardrobe, a desk. Each one arrives at its real size from a real seller, and the total adds up as you go.',
    },
];

export const pressable =
    'transition-[transform,background-color,color] duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)] active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100';

function enter(step: number): {
    className: string;
    style: React.CSSProperties;
} {
    return {
        className: 'animate-enter motion-reduce:animate-none',
        style: { animationDelay: `${150 + step * 90}ms` },
    };
}

function HeroActions({ className }: { className?: string }) {
    return (
        <div className={cn('flex flex-wrap items-center gap-3', className)}>
            <Link
                href={register()}
                className={cn(
                    'inline-flex h-12 items-center rounded-full bg-[#c2410c] px-6 text-sm font-medium text-white hover:bg-[#a8380b]',
                    pressable,
                )}
            >
                Plan your room
            </Link>
            <Link
                href={login()}
                className={cn(
                    'inline-flex h-12 items-center rounded-full px-5 text-sm font-medium text-stone-700 ring-1 ring-stone-900/10 hover:bg-white hover:text-stone-900',
                    pressable,
                )}
            >
                Log in
            </Link>
        </div>
    );
}

function ChapterText({
    chapter,
    index,
    animateIn = false,
}: {
    chapter: Chapter;
    index: number;
    animateIn?: boolean;
}) {
    const Heading = index === 0 ? 'h1' : 'h2';
    const step = (offset: number) =>
        animateIn ? enter(offset) : { className: '', style: undefined };

    return (
        <div className="grid max-w-md gap-6">
            <p
                className={cn(
                    'font-mono text-[11px] tracking-[0.2em] text-stone-400 uppercase',
                    step(0).className,
                )}
                style={step(0).style}
            >
                <span className="text-[#c2410c]">
                    {String(index + 1).padStart(2, '0')}
                </span>
                <span className="mx-2">/</span>
                {chapter.label}
            </p>
            <Heading
                className={cn(
                    'text-4xl leading-[1.04] font-semibold tracking-[-0.035em] text-balance text-stone-900 sm:text-5xl xl:text-[3.5rem]',
                    step(1).className,
                )}
                style={step(1).style}
            >
                {chapter.title}
            </Heading>
            <p
                className={cn(
                    'text-base leading-relaxed text-pretty text-stone-500 sm:text-lg',
                    step(2).className,
                )}
                style={step(2).style}
            >
                {chapter.body}
            </p>
            {index === 0 && (
                <HeroActions
                    className={step(3).className}
                    {...(animateIn ? { style: step(3).style } : {})}
                />
            )}
        </div>
    );
}

function Wrap({
    children,
    className,
}: {
    children: ReactNode;
    className?: string;
}) {
    return (
        <div
            className={cn('mx-auto w-full max-w-7xl px-5 sm:px-10', className)}
        >
            {children}
        </div>
    );
}

/**
 * Desktop: one pinned screen whose text and room follow scroll progress.
 */
function PinnedStory() {
    const rootRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const root = rootRef.current;

        if (!root) {
            return;
        }

        let isCancelled = false;
        let revert: (() => void) | undefined;

        void Promise.all([import('gsap'), import('gsap/ScrollTrigger')]).then(
            ([{ gsap }, { ScrollTrigger }]) => {
                if (isCancelled) {
                    return;
                }

                gsap.registerPlugin(ScrollTrigger);

                const mm = gsap.matchMedia();
                revert = () => mm.revert();

                mm.add(
                    '(min-width: 1024px) and (prefers-reduced-motion: no-preference)',
                    () => {
                        const q = gsap.utils.selector(root);
                        const chapterEls = q('[data-chapter]');
                        const pieces = q('[data-piece]');
                        const rows = q('[data-row]');

                        gsap.set(pieces, { opacity: 0 });
                        gsap.set(rows, { opacity: 0 });
                        gsap.set(q('[data-total]'), { opacity: 0 });

                        const tl = gsap.timeline({
                            defaults: { ease: 'power2.inOut' },
                            scrollTrigger: {
                                trigger: root,
                                start: 'top top',
                                end: '+=320%',
                                pin: true,
                                scrub: 0.6,
                                snap: {
                                    snapTo: 'labels',
                                    duration: { min: 0.25, max: 0.7 },
                                    delay: 0.08,
                                    ease: 'power2.inOut',
                                },
                            },
                        });

                        tl.addLabel('empty', 0);

                        tl.fromTo(
                            q('[data-progress]'),
                            { scaleX: 0 },
                            { scaleX: 1, duration: 3.4, ease: 'none' },
                            0,
                        );

                        // 1 → 2: the photo is scanned, then becomes the room.
                        tl.to(
                            chapterEls[0],
                            { autoAlpha: 0, y: -28, duration: 0.3 },
                            0.3,
                        )
                            .fromTo(
                                chapterEls[1],
                                { autoAlpha: 0, y: 28 },
                                {
                                    autoAlpha: 1,
                                    y: 0,
                                    duration: 0.35,
                                    ease: 'power3.out',
                                },
                                0.55,
                            )
                            .to(
                                q('[data-scan]'),
                                { opacity: 1, duration: 0.1 },
                                0.25,
                            )
                            .fromTo(
                                q('[data-scan]'),
                                { yPercent: 0 },
                                { yPercent: 100, duration: 0.6, ease: 'none' },
                                0.25,
                            )
                            .to(
                                q('[data-scan]'),
                                { opacity: 0, duration: 0.1 },
                                0.85,
                            )
                            .to(
                                q('[data-photo]'),
                                {
                                    scale: 0.24,
                                    duration: 0.4,
                                    ease: 'power3.inOut',
                                },
                                0.95,
                            )
                            .to(
                                q('[data-room]'),
                                { opacity: 1, duration: 0.25 },
                                1.0,
                            )
                            .fromTo(
                                q('[data-wall]'),
                                { scaleY: 0, transformOrigin: '50% 100%' },
                                {
                                    scaleY: 1,
                                    duration: 0.4,
                                    stagger: 0.08,
                                    ease: 'power3.out',
                                },
                                1.05,
                            )
                            .fromTo(
                                q('[data-grid]'),
                                { opacity: 0 },
                                { opacity: 1, duration: 0.3 },
                                1.2,
                            )
                            .fromTo(
                                q('[data-outline]'),
                                { opacity: 0 },
                                { opacity: 0.9, duration: 0.3 },
                                1.3,
                            );

                        tl.addLabel('room', 1.7);

                        // 2 → 3: furniture lands piece by piece.
                        tl.to(
                            chapterEls[1],
                            { autoAlpha: 0, y: -28, duration: 0.3 },
                            1.85,
                        )
                            .fromTo(
                                chapterEls[2],
                                { autoAlpha: 0, y: 28 },
                                {
                                    autoAlpha: 1,
                                    y: 0,
                                    duration: 0.35,
                                    ease: 'power3.out',
                                },
                                2.05,
                            )
                            .to(
                                q('[data-outline]'),
                                { opacity: 0, duration: 0.3 },
                                1.9,
                            )
                            .to(
                                q('[data-grid]'),
                                { opacity: 0.35, duration: 0.3 },
                                1.9,
                            )
                            .fromTo(
                                q('[data-receipt]'),
                                { opacity: 0, y: 16 },
                                {
                                    opacity: 1,
                                    y: 0,
                                    duration: 0.3,
                                    ease: 'power3.out',
                                },
                                2.0,
                            )
                            .fromTo(
                                pieces,
                                { opacity: 0, y: -46 },
                                {
                                    opacity: 1,
                                    y: 0,
                                    duration: 0.3,
                                    stagger: 0.12,
                                    ease: 'power3.out',
                                },
                                2.05,
                            )
                            .to(
                                rows,
                                { opacity: 1, duration: 0.15, stagger: 0.12 },
                                2.2,
                            )
                            .to(
                                q('[data-total]'),
                                { opacity: 1, duration: 0.2 },
                                3.15,
                            );

                        tl.addLabel('furnished', 3.4);
                    },
                );
            },
        );

        return () => {
            isCancelled = true;
            revert?.();
        };
    }, []);

    return (
        <div
            ref={rootRef}
            className="relative hidden h-svh overflow-hidden lg:block lg:motion-reduce:hidden"
        >
            <Wrap className="grid h-full grid-cols-[minmax(0,5fr)_minmax(0,7fr)] items-center gap-16 pt-16">
                <div className="flex h-full flex-col justify-center gap-12">
                    <div className="grid">
                        {chapters.map((chapter, index) => (
                            <div
                                key={chapter.stage}
                                data-chapter
                                className={cn(
                                    'col-start-1 row-start-1 self-center',
                                    index > 0 && 'invisible opacity-0',
                                )}
                            >
                                <ChapterText
                                    chapter={chapter}
                                    index={index}
                                    animateIn={index === 0}
                                />
                            </div>
                        ))}
                    </div>

                    <div
                        className={cn(
                            'grid max-w-md gap-3',
                            enter(4).className,
                        )}
                        style={enter(4).style}
                    >
                        <div className="h-px w-full bg-stone-900/10">
                            <div
                                data-progress
                                className="h-px w-full origin-left scale-x-0 bg-[#c2410c]"
                            />
                        </div>
                        <ol className="grid grid-cols-3 font-mono text-[10px] tracking-[0.14em] text-stone-400 uppercase">
                            {chapters.map((chapter) => (
                                <li key={chapter.stage}>{chapter.label}</li>
                            ))}
                        </ol>
                    </div>
                </div>

                <div
                    className={cn(
                        '[&_[data-receipt]]:opacity-0 [&_[data-room]]:opacity-0',
                        enter(2).className,
                    )}
                    style={enter(2).style}
                >
                    <StoryRoom />
                </div>
            </Wrap>
        </div>
    );
}

/**
 * Phones and reduced motion: the same chapters, stacked, each with its still.
 */
function StackedStory() {
    return (
        <div className="lg:hidden lg:motion-reduce:block">
            {chapters.map((chapter, index) => (
                <section
                    key={chapter.stage}
                    className={cn('py-14 sm:py-20', index === 0 && 'pt-28')}
                >
                    <Wrap className="grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center lg:gap-16">
                        <ChapterText
                            chapter={chapter}
                            index={index}
                            animateIn={index === 0}
                        />
                        <StoryRoom stage={chapter.stage} />
                    </Wrap>
                </section>
            ))}
        </div>
    );
}

export default function RoomStory() {
    return (
        <>
            <PinnedStory />
            <StackedStory />
        </>
    );
}
