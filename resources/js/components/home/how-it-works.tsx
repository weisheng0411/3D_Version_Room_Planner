import { useRef, useState } from 'react';
import PhotoFrame, { photos } from '@/components/site/photo-frame';
import type { Photo } from '@/components/site/photo-frame';
import { Eyebrow, display } from '@/components/site/site-text';
import { always, useReveal, useScrollMotion } from '@/lib/scroll-motion';
import { cn } from '@/lib/utils';

const steps: Array<{ title: string; text: string; photo: Photo }> = [
    {
        title: 'Scan your room',
        text: 'Walk the room with your phone. In a minute you have a model with true walls, windows and doors.',
        photo: photos.stepScan,
    },
    {
        title: 'Choose the surfaces',
        text: 'Paint, plaster, timber, tile. Swap them in place and see them under your own daylight.',
        photo: photos.stepSurfaces,
    },
    {
        title: 'Place real furniture',
        text: 'New pieces and second-hand finds from local sellers, each modelled at its real size.',
        photo: photos.stepFurniture,
    },
    {
        title: 'Buy within budget',
        text: 'The total updates as you place. When it fits, buy everything from one list.',
        photo: photos.stepBudget,
    },
];

export default function HowItWorks() {
    const root = useRef<HTMLElement>(null);
    const [active, setActive] = useState(0);

    useReveal(root);
    useScrollMotion(
        root,
        (_gsap, ScrollTrigger, element) => {
            element
                .querySelectorAll<HTMLElement>('[data-step]')
                .forEach((step, index) => {
                    ScrollTrigger.create({
                        trigger: step,
                        start: 'top 55%',
                        end: 'bottom 55%',
                        onToggle: ({ isActive }) => {
                            if (isActive) {
                                setActive(index);
                            }
                        },
                    });
                });
        },
        always,
    );

    return (
        <section
            ref={root}
            id="how-it-works"
            className="scroll-mt-16 bg-espresso text-paper"
        >
            <div className="mx-auto max-w-[90rem] px-5 py-24 sm:px-10 lg:py-36">
                <div className="grid gap-6 border-b border-paper/15 pb-12 lg:grid-cols-12">
                    <Eyebrow index="02" className="text-paper/50 lg:col-span-4">
                        How it works
                    </Eyebrow>
                    <h2
                        data-reveal
                        className={cn(
                            display,
                            'text-[clamp(2.5rem,5vw,5rem)] leading-[1] lg:col-span-8',
                        )}
                    >
                        Four steps from bare walls to a room you can live in.
                    </h2>
                </div>

                <div className="grid gap-12 pt-12 lg:grid-cols-12 lg:gap-8">
                    <div className="hidden lg:col-span-6 lg:block">
                        <div className="sticky top-24 aspect-[4/5] max-h-[calc(100svh-8rem)] w-full overflow-hidden rounded-[6px]">
                            {steps.map((step, index) => (
                                <div
                                    key={step.title}
                                    aria-hidden={index !== active}
                                    className={cn(
                                        'absolute inset-0 transition-[opacity,transform] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
                                        index === active
                                            ? 'scale-100 opacity-100'
                                            : 'scale-[1.04] opacity-0',
                                    )}
                                >
                                    <PhotoFrame
                                        photo={step.photo}
                                        className="size-full"
                                    />
                                </div>
                            ))}
                            <span className="absolute right-4 bottom-4 font-mono text-[11px] tracking-[0.16em] text-paper/80">
                                {String(active + 1).padStart(2, '0')} / 04
                            </span>
                        </div>
                    </div>

                    <ol className="grid lg:col-span-5 lg:col-start-8">
                        {steps.map((step, index) => (
                            <li
                                key={step.title}
                                data-step
                                className="grid content-center gap-5 border-b border-paper/15 py-10 last:border-b-0 lg:min-h-[75svh] lg:py-0"
                            >
                                <PhotoFrame
                                    photo={step.photo}
                                    className="aspect-[4/3] rounded-[6px] lg:hidden"
                                />
                                <span
                                    className={cn(
                                        'font-serif text-6xl leading-none transition-colors duration-500 lg:text-8xl',
                                        index === active
                                            ? 'text-brand'
                                            : 'text-paper/25',
                                    )}
                                >
                                    {String(index + 1).padStart(2, '0')}
                                </span>
                                <h3
                                    className={cn(
                                        display,
                                        'text-3xl lg:text-4xl',
                                    )}
                                >
                                    {step.title}
                                </h3>
                                <p className="max-w-md text-lg leading-relaxed text-paper/65">
                                    {step.text}
                                </p>
                            </li>
                        ))}
                    </ol>
                </div>
            </div>
        </section>
    );
}
