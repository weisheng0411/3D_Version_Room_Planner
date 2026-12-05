import { useRef } from 'react';
import PhotoFrame, { photos } from '@/components/site/photo-frame';
import { Eyebrow, display } from '@/components/site/site-text';
import { useReveal, useScrollMotion } from '@/lib/scroll-motion';
import { cn } from '@/lib/utils';

export default function Manifesto() {
    const root = useRef<HTMLElement>(null);

    useReveal(root);
    useScrollMotion(root, (gsap, _ScrollTrigger, element) => {
        gsap.fromTo(
            element.querySelector('[data-drift-frame] [data-photo-media]'),
            { yPercent: -6, scale: 1.14 },
            {
                yPercent: 6,
                scale: 1.14,
                ease: 'none',
                scrollTrigger: {
                    trigger: element.querySelector('[data-drift-frame]'),
                    start: 'top bottom',
                    end: 'bottom top',
                    scrub: true,
                },
            },
        );
    });

    return (
        <section ref={root} className="bg-canvas text-espresso">
            <div className="mx-auto grid max-w-[90rem] gap-16 px-5 py-24 sm:px-10 lg:py-40">
                <Eyebrow index="01" className="text-umber">
                    Why RoomFit
                </Eyebrow>
                <p
                    data-reveal
                    className={cn(
                        display,
                        'max-w-[18ch] text-[clamp(2.75rem,7.4vw,8.5rem)] leading-[0.95]',
                    )}
                >
                    Most rooms are bought one piece at a time, and regretted{' '}
                    <em className="text-brand italic">all at once.</em>
                </p>

                <div className="grid gap-10 border-t border-hairline pt-10 lg:grid-cols-12 lg:gap-8">
                    <div className="grid content-start gap-6 lg:col-span-4">
                        <p
                            data-reveal
                            className="max-w-sm text-lg leading-relaxed text-umber"
                        >
                            The sofa looked smaller in the shop. The rug was the
                            wrong warmth. The total crept past what you meant to
                            spend.
                        </p>
                        <p
                            data-reveal
                            className="max-w-sm text-lg leading-relaxed text-umber"
                        >
                            RoomFit lets you see the whole room first, at true
                            scale and true cost, so every piece earns its place
                            before it arrives.
                        </p>
                    </div>
                    <div
                        data-drift-frame
                        data-reveal
                        className="overflow-hidden rounded-[6px] lg:col-span-8"
                    >
                        <PhotoFrame
                            photo={photos.manifesto}
                            className="aspect-[16/10]"
                        />
                    </div>
                </div>
            </div>
        </section>
    );
}
