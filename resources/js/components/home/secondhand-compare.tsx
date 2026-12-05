import { MoveHorizontal } from 'lucide-react';
import { useRef, useState } from 'react';
import PhotoFrame, { photos } from '@/components/site/photo-frame';
import { Eyebrow, SampleTag, display } from '@/components/site/site-text';
import { useReveal } from '@/lib/scroll-motion';
import { cn } from '@/lib/utils';

const details = [
    { label: 'Piece', value: 'Rattan armchair, 1970s' },
    { label: 'Size', value: '72 × 78 × 80 cm' },
    { label: 'Condition', value: 'Good, light wear on one arm' },
    { label: 'Seller', value: 'Local seller · 4 km away' },
    { label: 'Price', value: 'RM 280' },
];

export default function SecondhandCompare() {
    const root = useRef<HTMLElement>(null);
    const [split, setSplit] = useState(50);

    useReveal(root);

    return (
        <section
            ref={root}
            id="marketplace"
            className="scroll-mt-16 bg-canvas text-espresso"
        >
            <div className="mx-auto grid max-w-[90rem] gap-14 px-5 py-24 sm:px-10 lg:grid-cols-12 lg:gap-8 lg:py-36">
                <div className="grid content-start gap-8 lg:col-span-4">
                    <Eyebrow index="03" className="text-umber">
                        Marketplace
                    </Eyebrow>
                    <h2
                        data-reveal
                        className={cn(
                            display,
                            'text-[clamp(2.5rem,4.6vw,4.75rem)] leading-[1]',
                        )}
                    >
                        Second-hand, seen properly.
                    </h2>
                    <p
                        data-reveal
                        className="max-w-sm text-lg leading-relaxed text-umber"
                    >
                        Sellers upload real photos. We turn each piece into a 3D
                        model you can drop into your own room, so a good find is
                        never a gamble.
                    </p>

                    <dl
                        data-reveal
                        className="grid border-t border-hairline text-sm"
                    >
                        {details.map((detail) => (
                            <div
                                key={detail.label}
                                className="flex justify-between gap-6 border-b border-hairline py-3"
                            >
                                <dt className="text-umber">{detail.label}</dt>
                                <dd className="text-right font-medium tabular-nums">
                                    {detail.value}
                                </dd>
                            </div>
                        ))}
                    </dl>
                    <SampleTag className="text-umber" />
                </div>

                <div data-reveal className="grid gap-4 lg:col-span-8">
                    <div className="relative aspect-[4/3] overflow-hidden rounded-[6px] select-none">
                        <PhotoFrame
                            photo={photos.sellerPhoto}
                            className="absolute inset-0"
                            labelClassName="top-14"
                        />
                        <div
                            className="absolute inset-0"
                            style={{ clipPath: `inset(0 0 0 ${split}%)` }}
                        >
                            <PhotoFrame
                                photo={photos.sellerPreview}
                                className="size-full"
                                labelClassName="top-auto right-3 bottom-14 left-auto"
                            />
                        </div>

                        <span className="absolute top-3 left-3 rounded-[4px] bg-espresso/80 px-2.5 py-1.5 font-mono text-[11px] tracking-[0.14em] text-paper uppercase">
                            Real photos
                        </span>
                        <span className="absolute right-3 bottom-3 rounded-[4px] bg-paper/90 px-2.5 py-1.5 font-mono text-[11px] tracking-[0.14em] text-espresso uppercase">
                            3D preview
                        </span>

                        <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-y-0 w-px bg-paper"
                            style={{ left: `${split}%` }}
                        >
                            <span className="absolute top-1/2 left-1/2 grid size-11 -translate-1/2 place-items-center rounded-full bg-paper text-espresso shadow-[0_8px_24px_-8px_rgb(20_14_10/0.5)]">
                                <MoveHorizontal className="size-4" />
                            </span>
                        </div>

                        <input
                            type="range"
                            min={5}
                            max={95}
                            value={split}
                            onChange={(event) =>
                                setSplit(Number(event.target.value))
                            }
                            aria-label="Compare the seller's photo with the 3D preview"
                            aria-valuetext={`${split}% seller photo`}
                            className="absolute inset-0 size-full cursor-ew-resize opacity-0"
                        />
                    </div>
                    <p className="text-sm text-umber">
                        Drag to compare the seller’s photo with the model in a
                        room.
                    </p>
                </div>
            </div>
        </section>
    );
}
