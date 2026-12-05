import { useRef } from 'react';
import { SiteLink } from '@/components/site/site-button';
import PhotoFrame, { photos } from '@/components/site/photo-frame';
import { display } from '@/components/site/site-text';
import { useReveal, useScrollMotion } from '@/lib/scroll-motion';
import { cn } from '@/lib/utils';
import { login, register } from '@/routes';

export default function ClosingCta() {
    const root = useRef<HTMLElement>(null);

    useReveal(root);
    useScrollMotion(root, (gsap, _ScrollTrigger, element) => {
        gsap.fromTo(
            element.querySelector('[data-closing-media] [data-photo-media]'),
            { scale: 1.12 },
            {
                scale: 1,
                ease: 'none',
                scrollTrigger: {
                    trigger: element,
                    start: 'top bottom',
                    end: 'bottom bottom',
                    scrub: true,
                },
            },
        );
    });

    return (
        <section
            ref={root}
            className="relative isolate flex min-h-[92svh] items-end overflow-hidden bg-espresso text-paper"
        >
            <div data-closing-media className="absolute inset-0 -z-10">
                <PhotoFrame
                    photo={photos.closing}
                    className="size-full"
                    labelClassName="top-6 left-5 sm:left-10"
                />
            </div>
            <div className="absolute inset-0 -z-10 bg-[linear-gradient(to_top,rgb(20_14_10/0.7),transparent_70%)]" />

            <div className="mx-auto grid w-full max-w-[90rem] gap-10 px-5 pb-16 sm:px-10 lg:pb-24">
                <h2
                    data-reveal
                    className={cn(
                        display,
                        'max-w-[14ch] text-[clamp(3rem,8vw,9rem)] leading-[0.92]',
                    )}
                >
                    Plan the room before you buy a thing.
                </h2>
                <div data-reveal className="flex flex-col gap-3 sm:flex-row">
                    <SiteLink href={register()} variant="light" scale="lg">
                        Get Started
                    </SiteLink>
                    <SiteLink
                        href={login()}
                        variant="outline"
                        scale="lg"
                        className="text-paper ring-paper/40 hover:bg-paper hover:text-espresso"
                    >
                        Login
                    </SiteLink>
                </div>
            </div>
        </section>
    );
}
