import PhotoFrame, { photos } from '@/components/site/photo-frame';
import type { Photo } from '@/components/site/photo-frame';
import { display } from '@/components/site/site-text';
import { cn } from '@/lib/utils';

type Props = {
    className?: string;
    photo?: Photo;
    title?: string;
    text?: string;
};

/** The photograph half of the sign-in and sign-up pages, slowly pushing in. */
export default function LoginShowcase({
    className,
    photo = photos.login,
    title = 'See it in your room before you buy.',
    text = 'Scan your room, place real pieces, keep to your budget.',
}: Props) {
    return (
        <section
            aria-label="Planova"
            className={cn(
                'relative isolate overflow-hidden bg-espresso text-paper',
                className,
            )}
        >
            <PhotoFrame
                photo={photo}
                priority
                className="absolute inset-0 -z-10"
                mediaClassName="origin-[60%_40%] animate-push-in motion-reduce:animate-none"
                labelClassName="top-4 right-4 left-auto lg:top-24 lg:right-auto lg:left-10"
            />
            <div className="absolute inset-0 -z-10 bg-[linear-gradient(to_top,rgb(20_14_10/0.7),rgb(20_14_10/0.1)_60%,rgb(20_14_10/0.25))]" />

            <div className="flex h-full flex-col justify-end gap-6 p-6 sm:p-10 lg:p-14">
                <h1
                    className={cn(
                        display,
                        'max-w-[12ch] animate-enter text-[clamp(2.25rem,5.4vw,6rem)] leading-[0.95] motion-reduce:animate-none',
                    )}
                >
                    {title}
                </h1>
                <p className="hidden max-w-sm animate-enter text-base leading-relaxed text-paper/75 [animation-delay:200ms] motion-reduce:animate-none sm:block">
                    {text}
                </p>
            </div>
        </section>
    );
}
