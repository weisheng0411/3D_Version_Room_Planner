import { useRef } from 'react';
import { SiteLink } from '@/components/site/site-button';
import PhotoFrame, { photos } from '@/components/site/photo-frame';
import type { Photo } from '@/components/site/photo-frame';
import { display } from '@/components/site/site-text';
import { cinematic, useScrollMotion } from '@/lib/scroll-motion';
import { cn } from '@/lib/utils';
import { register } from '@/routes';

type Stage = {
    label: string;
    text: string;
    photo: Photo;
};

const stages: Stage[] = [
    {
        label: 'Empty room',
        text: 'Your room in 3D, to the centimetre, before a single thing is bought.',
        photo: photos.heroEmpty,
    },
    {
        label: 'Surfaces',
        text: 'Try the limewash, the oak, the tile. See how the light falls on each before you commit.',
        photo: photos.heroSurfaces,
    },
    {
        label: 'Furniture',
        text: 'Place real pieces, new or second-hand, at their true size. Walk around them.',
        photo: photos.heroFurniture,
    },
    {
        label: 'Your budget',
        text: 'Every piece is priced as you go, so the room you love is a room you can afford.',
        photo: photos.heroBudget,
    },
    {
        label: 'Move in',
        text: 'Buy with confidence. The room you planned is the room you live in.',
        photo: photos.closing,
    },
];

const total = String(stages.length).padStart(2, '0');

/** Timeline length of one stage. The scroll distance per stage is set below. */
const segment = 1;

/** Viewport heights of scrolling per stage change: smaller is faster. */
const scrollPerStage = 55;

export default function HeroSequence() {
    const root = useRef<HTMLElement>(null);

    useScrollMotion(
        root,
        (gsap, _ScrollTrigger, element) => {
            const q = gsap.utils.selector(element);
            const frames = q('[data-hero-frame]');
            const captions = q('[data-hero-caption]');
            const bars = q('[data-hero-bar]');
            const counter = q('[data-hero-count]')[0];

            gsap.set(frames.slice(1), { autoAlpha: 0 });
            gsap.set(captions.slice(1), { autoAlpha: 0, y: 24 });
            gsap.set(bars.slice(1), { scaleX: 0 });

            const tl = gsap.timeline({
                defaults: { ease: 'none' },
                scrollTrigger: {
                    trigger: q('[data-hero-pin]')[0],
                    start: 'top top',
                    end: `+=${(stages.length - 1) * scrollPerStage}%`,
                    pin: true,
                    // Lay out the pin first so triggers further down measure after it.
                    refreshPriority: 1,
                    scrub: 0.6,
                    snap: {
                        snapTo: 'labels',
                        duration: { min: 0.2, max: 0.6 },
                        ease: 'power2.inOut',
                    },
                    onUpdate: (self) => {
                        if (counter) {
                            const index = Math.round(
                                self.progress * (stages.length - 1),
                            );
                            counter.textContent = String(index + 1).padStart(
                                2,
                                '0',
                            );
                        }
                    },
                },
            });

            // One slow push-in across the whole sequence.
            tl.fromTo(
                q('[data-photo-media]'),
                { scale: 1.12 },
                { scale: 1, duration: segment * (stages.length - 1) },
                0,
            );

            stages.forEach((_, index) => {
                tl.addLabel(`stage-${index}`, index * segment);

                if (index === 0) {
                    return;
                }

                const at = (index - 1) * segment + 0.3;

                // The next photo cross-fades in over the previous one.
                tl.to(frames[index], { autoAlpha: 1, duration: 0.7 }, at)
                    .to(
                        captions[index - 1],
                        { autoAlpha: 0, y: -24, duration: 0.35 },
                        at,
                    )
                    .to(
                        captions[index],
                        {
                            autoAlpha: 1,
                            y: 0,
                            duration: 0.4,
                            ease: 'power2.out',
                        },
                        at + 0.35,
                    )
                    .to(bars[index], { scaleX: 1, duration: 0.7 }, at);
            });
        },
        cinematic,
    );

    return (
        <section
            ref={root}
            aria-label="From empty room to finished room"
            className="bg-espresso"
        >
            {/* Wide screens with motion: one pinned frame that changes as you scroll. */}
            <div
                data-hero-pin
                className="relative hidden h-svh overflow-hidden lg:block lg:motion-reduce:hidden"
            >
                <div className="absolute inset-0">
                    {stages.map((stage, index) => (
                        <div
                            key={stage.label}
                            data-hero-frame
                            className={cn(
                                'absolute inset-0',
                                index > 0 && 'opacity-0',
                            )}
                            style={{ zIndex: index }}
                        >
                            <PhotoFrame
                                photo={stage.photo}
                                priority={index === 0}
                                className="size-full"
                                mediaClassName="will-change-transform"
                                labelClassName="top-24 left-10"
                            />
                        </div>
                    ))}
                </div>
                <div className="absolute inset-0 z-20 bg-[linear-gradient(to_top,rgb(20_14_10/0.85),rgb(20_14_10/0.3)_45%,transparent_75%)]" />

                <p className="absolute top-24 right-10 z-30 font-serif text-[clamp(4rem,8vw,8rem)] leading-none text-paper/90 tabular-nums">
                    <span data-hero-count>01</span>
                    <span className="text-[0.35em] text-paper/50">
                        {' '}
                        / {total}
                    </span>
                </p>

                <div className="absolute inset-x-0 bottom-0 z-30 mx-auto grid max-w-[90rem] grid-cols-[minmax(0,1fr)_20rem] items-end gap-16 px-10 pb-14">
                    <div className="grid gap-8">
                        <h1
                            className={cn(
                                display,
                                'max-w-[13ch] animate-enter text-[clamp(3.5rem,6.6vw,7.5rem)] leading-[0.95] text-paper motion-reduce:animate-none',
                            )}
                        >
                            See it in your room before you buy.
                        </h1>
                        <div className="relative h-24 max-w-xl">
                            {stages.map((stage, index) => (
                                <div
                                    key={stage.label}
                                    data-hero-caption
                                    className={cn(
                                        'absolute inset-0 grid content-start gap-2',
                                        index > 0 && 'invisible opacity-0',
                                    )}
                                >
                                    <p className="font-mono text-[11px] tracking-[0.16em] text-paper/60 uppercase">
                                        {String(index + 1).padStart(2, '0')} /{' '}
                                        {total} · {stage.label}
                                    </p>
                                    <p className="text-lg leading-relaxed text-paper/85">
                                        {stage.text}
                                    </p>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="grid gap-6">
                        <ol className="grid gap-2">
                            {stages.map((stage, index) => (
                                <li key={stage.label} className="grid gap-1.5">
                                    <span className="font-mono text-[10px] tracking-[0.16em] text-paper/70 uppercase">
                                        {String(index + 1).padStart(2, '0')}{' '}
                                        {stage.label}
                                    </span>
                                    <span className="h-px bg-paper/20">
                                        <span
                                            data-hero-bar
                                            className={cn(
                                                'block h-px origin-left bg-paper',
                                                index > 0 && 'scale-x-0',
                                            )}
                                        />
                                    </span>
                                </li>
                            ))}
                        </ol>
                        <SiteLink
                            href={register()}
                            variant="light"
                            scale="lg"
                            className="w-full"
                        >
                            Plan your room
                        </SiteLink>
                    </div>
                </div>
            </div>

            {/* Phones and reduced motion: the stages, one under another. */}
            <div className="bg-canvas pt-16 lg:hidden lg:motion-reduce:block">
                <div className="mx-auto grid max-w-[90rem] gap-6 px-5 pt-12 pb-10 sm:px-10">
                    <h1
                        className={cn(
                            display,
                            'text-[clamp(2.75rem,11vw,5.5rem)] leading-[0.95] text-espresso',
                        )}
                    >
                        See it in your room before you buy.
                    </h1>
                    <SiteLink
                        href={register()}
                        variant="dark"
                        scale="lg"
                        className="w-full sm:w-fit"
                    >
                        Plan your room
                    </SiteLink>
                </div>
                <ol className="mx-auto grid max-w-[90rem] gap-10 px-5 pb-16 sm:grid-cols-2 sm:px-10">
                    {stages.map((stage, index) => (
                        <li key={stage.label} className="grid gap-4">
                            <PhotoFrame
                                photo={stage.photo}
                                className="aspect-[4/5] rounded-[6px] sm:aspect-[16/10]"
                            />
                            <div className="grid gap-1.5 border-t border-hairline pt-4">
                                <p className="font-mono text-[11px] tracking-[0.16em] text-umber uppercase">
                                    {String(index + 1).padStart(2, '0')} /{' '}
                                    {total} · {stage.label}
                                </p>
                                <p className="text-base leading-relaxed text-umber">
                                    {stage.text}
                                </p>
                            </div>
                        </li>
                    ))}
                </ol>
            </div>
        </section>
    );
}
