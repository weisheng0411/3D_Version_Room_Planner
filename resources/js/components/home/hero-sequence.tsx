import { useRef } from 'react';
import { SiteLink } from '@/components/site/site-button';
import PhotoFrame, { photos } from '@/components/site/photo-frame';
import type { Photo } from '@/components/site/photo-frame';
import { display } from '@/components/site/site-text';
import { cinematic, useScrollMotion } from '@/lib/scroll-motion';
import { cn } from '@/lib/utils';
import { register } from '@/routes';

/**
 * Continuous frames for the hero, in order from empty room to finished room.
 * Leave empty to cross-fade the four stage photos instead. To switch to a
 * frame sequence, export frames to public/images/home/hero/frames/ and list
 * them, e.g.
 *   Array.from({ length: 120 }, (_, i) =>
 *       `/images/home/hero/frames/${String(i + 1).padStart(4, '0')}.jpg`)
 */
const heroFrames: string[] = [];

type Stage = {
    label: string;
    text: string;
    photo: Photo;
};

const stages: Stage[] = [
    {
        label: 'Empty room',
        text: 'Scan the room as it is. Walls, windows and every awkward corner, to the centimetre.',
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
];

const segment = 1.2;

export default function HeroSequence() {
    const root = useRef<HTMLElement>(null);

    useScrollMotion(
        root,
        (gsap, _ScrollTrigger, element) => {
            const q = gsap.utils.selector(element);
            const frames = q('[data-hero-frame]');
            const captions = q('[data-hero-caption]');
            const bars = q('[data-hero-bar]');
            const canvas =
                element.querySelector<HTMLCanvasElement>('[data-hero-canvas]');

            gsap.set(frames.slice(1), { autoAlpha: 0 });
            gsap.set(captions.slice(1), { autoAlpha: 0, y: 24 });
            gsap.set(bars.slice(1), { scaleX: 0 });

            const tl = gsap.timeline({
                defaults: { ease: 'none' },
                scrollTrigger: {
                    trigger: q('[data-hero-pin]')[0],
                    start: 'top top',
                    end: '+=320%',
                    pin: true,
                    // Lay out the pin first so triggers further down measure after it.
                    refreshPriority: 1,
                    scrub: 0.6,
                    snap: {
                        snapTo: 'labels',
                        duration: { min: 0.2, max: 0.6 },
                        ease: 'power2.inOut',
                    },
                },
            });

            tl.fromTo(
                q('[data-photo-media], [data-hero-canvas]'),
                { scale: 1.12 },
                { scale: 1, duration: segment * (stages.length - 1) },
                0,
            );

            stages.forEach((_, index) => {
                tl.addLabel(`stage-${index}`, index * segment);

                if (index === 0) {
                    return;
                }

                const at = (index - 1) * segment + 0.35;

                tl.to(frames[index], { autoAlpha: 1, duration: 0.85 }, at)
                    .to(
                        captions[index - 1],
                        { autoAlpha: 0, y: -24, duration: 0.4 },
                        at,
                    )
                    .to(
                        captions[index],
                        {
                            autoAlpha: 1,
                            y: 0,
                            duration: 0.45,
                            ease: 'power2.out',
                        },
                        at + 0.4,
                    )
                    .to(bars[index], { scaleX: 1, duration: 0.85 }, at);
            });

            if (!canvas || heroFrames.length === 0) {
                return;
            }

            const context = canvas.getContext('2d');
            const images = heroFrames.map((source) => {
                const image = new Image();
                image.src = source;

                return image;
            });
            let current = -1;

            const draw = (progress: number) => {
                const index = Math.round(progress * (images.length - 1));
                const image = images[index];

                if (!context || index === current || !image.complete) {
                    return;
                }

                current = index;
                const { width, height } = canvas.getBoundingClientRect();
                canvas.width = width * devicePixelRatio;
                canvas.height = height * devicePixelRatio;
                const scale = Math.max(
                    canvas.width / image.naturalWidth,
                    canvas.height / image.naturalHeight,
                );
                const drawWidth = image.naturalWidth * scale;
                const drawHeight = image.naturalHeight * scale;
                context.drawImage(
                    image,
                    (canvas.width - drawWidth) / 2,
                    (canvas.height - drawHeight) / 2,
                    drawWidth,
                    drawHeight,
                );
            };

            images[0].onload = () => draw(0);
            tl.eventCallback('onUpdate', () => draw(tl.progress()));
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
                <div
                    data-hero-media
                    className="absolute inset-0 will-change-transform"
                >
                    {heroFrames.length > 0 ? (
                        <canvas
                            data-hero-canvas
                            className="size-full"
                            aria-hidden="true"
                        />
                    ) : (
                        stages.map((stage, index) => (
                            <div
                                key={stage.label}
                                data-hero-frame
                                className={cn(
                                    'absolute inset-0',
                                    index > 0 && 'opacity-0',
                                )}
                            >
                                <PhotoFrame
                                    photo={stage.photo}
                                    priority={index === 0}
                                    className="size-full"
                                    labelClassName="top-24 left-10"
                                />
                            </div>
                        ))
                    )}
                </div>
                <div className="absolute inset-0 bg-[linear-gradient(to_top,rgb(20_14_10/0.8),rgb(20_14_10/0.3)_45%,transparent_75%)]" />

                <div className="absolute inset-x-0 bottom-0 mx-auto grid max-w-[90rem] grid-cols-[minmax(0,1fr)_20rem] items-end gap-16 px-10 pb-14">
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
                                        {String(index + 1).padStart(2, '0')} /
                                        04 · {stage.label}
                                    </p>
                                    <p className="text-lg leading-relaxed text-paper/85">
                                        {stage.text}
                                    </p>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="grid gap-6">
                        <ol className="grid gap-3">
                            {stages.map((stage, index) => (
                                <li key={stage.label} className="grid gap-2">
                                    <span className="font-mono text-[11px] tracking-[0.16em] text-paper/70 uppercase">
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

            {/* Phones and reduced motion: the four stages, one under another. */}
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
                <ol className="mx-auto grid max-w-[90rem] gap-10 px-5 pb-16 sm:px-10 lg:grid-cols-2">
                    {stages.map((stage, index) => (
                        <li key={stage.label} className="grid gap-4">
                            <PhotoFrame
                                photo={stage.photo}
                                className="aspect-[4/5] rounded-[6px] sm:aspect-[16/10]"
                            />
                            <div className="grid gap-1.5 border-t border-hairline pt-4">
                                <p className="font-mono text-[11px] tracking-[0.16em] text-umber uppercase">
                                    {String(index + 1).padStart(2, '0')} / 04 ·{' '}
                                    {stage.label}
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
