import type { RefObject } from 'react';
import { useEffect } from 'react';

type Gsap = typeof import('gsap').gsap;
type ScrollTriggerType = typeof import('gsap/ScrollTrigger').ScrollTrigger;

/** Motion is on: any screen, reduced motion not requested. */
export const motionOk = '(prefers-reduced-motion: no-preference)';

/** Always: for scroll tracking that changes state, not motion. */
export const always = 'all';

/** Pinned, scrubbed scenes: wide screens only, and only with motion. */
export const cinematic =
    '(min-width: 1024px) and (prefers-reduced-motion: no-preference)';

/**
 * Load GSAP + ScrollTrigger on demand and run `setup` inside a matchMedia
 * context for `query`. Everything it creates is reverted when the query
 * stops matching or the component unmounts.
 */
export function useScrollMotion(
    root: RefObject<HTMLElement | null>,
    setup: (
        gsap: Gsap,
        ScrollTrigger: ScrollTriggerType,
        element: HTMLElement,
    ) => void | (() => void),
    query: string = motionOk,
): void {
    useEffect(() => {
        let isCancelled = false;
        let revert: (() => void) | undefined;

        void Promise.all([import('gsap'), import('gsap/ScrollTrigger')]).then(
            ([{ gsap }, { ScrollTrigger }]) => {
                const element = root.current;

                if (isCancelled || !element) {
                    return;
                }

                gsap.registerPlugin(ScrollTrigger);
                const mm = gsap.matchMedia();
                mm.add(query, () => setup(gsap, ScrollTrigger, element));
                revert = () => mm.revert();
                ScrollTrigger.refresh();
            },
        );

        return () => {
            isCancelled = true;
            revert?.();
        };
        // `setup` is defined inline by callers and is static by design.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [root, query]);
}

/**
 * Fade and lift every `[data-reveal]` inside `root` as it scrolls into view.
 * Elements stay visible if JavaScript or motion is off.
 */
export function useReveal(root: RefObject<HTMLElement | null>): void {
    useScrollMotion(root, (gsap, ScrollTrigger, element) => {
        const targets = element.querySelectorAll<HTMLElement>('[data-reveal]');

        gsap.set(targets, { autoAlpha: 0, y: 28 });
        ScrollTrigger.batch(targets, {
            start: 'top 88%',
            once: true,
            onEnter: (batch) =>
                gsap.to(batch, {
                    autoAlpha: 1,
                    y: 0,
                    duration: 0.9,
                    ease: 'power3.out',
                    stagger: 0.08,
                    overwrite: true,
                }),
        });
    });
}
