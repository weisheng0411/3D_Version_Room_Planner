import { useRef } from 'react';
import { SiteLink } from '@/components/site/site-button';
import PhotoFrame, { photos } from '@/components/site/photo-frame';
import { Eyebrow, display } from '@/components/site/site-text';
import { useReveal } from '@/lib/scroll-motion';
import { cn } from '@/lib/utils';
import { register } from '@/routes';

const points = [
    {
        title: 'List with a few photos',
        text: 'Add photos and measurements. That is all we need.',
    },
    {
        title: 'We build the 3D model',
        text: 'Your piece becomes a model buyers can place in their own rooms.',
    },
    {
        title: 'Found when it fits',
        text: 'Buyers nearby see it when it suits their room and their budget.',
    },
];

export default function ForSellers() {
    const root = useRef<HTMLElement>(null);

    useReveal(root);

    return (
        <section
            ref={root}
            id="for-sellers"
            className="scroll-mt-16 bg-sand text-espresso"
        >
            <div className="mx-auto grid max-w-[90rem] gap-14 px-5 py-24 sm:px-10 lg:grid-cols-12 lg:items-center lg:gap-8 lg:py-36">
                <div
                    data-reveal
                    className="overflow-hidden rounded-[6px] lg:col-span-6"
                >
                    <PhotoFrame
                        photo={photos.sellers}
                        className="aspect-[4/5]"
                    />
                </div>

                <div className="grid content-start gap-8 lg:col-span-5 lg:col-start-8">
                    <Eyebrow index="05" className="text-umber">
                        For Sellers
                    </Eyebrow>
                    <h2
                        data-reveal
                        className={cn(
                            display,
                            'text-[clamp(2.5rem,4.6vw,4.75rem)] leading-[1]',
                        )}
                    >
                        Your piece, in someone’s room.
                    </h2>
                    <ol className="grid border-t border-espresso/15">
                        {points.map((point, index) => (
                            <li
                                key={point.title}
                                data-reveal
                                className="grid grid-cols-[3rem_1fr] gap-x-4 gap-y-1 border-b border-espresso/15 py-5"
                            >
                                <span className="row-span-2 font-mono text-xs text-umber">
                                    {String(index + 1).padStart(2, '0')}
                                </span>
                                <span className="text-lg font-medium">
                                    {point.title}
                                </span>
                                <span className="text-umber">{point.text}</span>
                            </li>
                        ))}
                    </ol>
                    <SiteLink
                        href={register()}
                        variant="dark"
                        scale="lg"
                        className="w-full sm:w-fit"
                    >
                        Start selling
                    </SiteLink>
                </div>
            </div>
        </section>
    );
}
