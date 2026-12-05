import { cn } from '@/lib/utils';

/**
 * A photograph, or a labelled stand-in until the photograph exists.
 *
 * Every image on the public pages is listed in `photos` below with its file
 * under public/images/. The current files are AI-generated samples for the
 * design demo; replace a file to swap the photo. Set `ready` to false to show
 * the labelled stand-in instead.
 */
export type Photo = {
    file: string;
    alt: string;
    ready: boolean;
    /** Placeholder fill, close to the photo's average colour. */
    tone: string;
};

const photo = (file: string, alt: string, tone: string): Photo => ({
    file,
    alt,
    ready: true,
    tone,
});

export const photos = {
    heroEmpty: photo(
        'home/hero/01-empty-room.jpg',
        'An empty living room with bare plaster walls and concrete floor in morning light',
        '#8d8173',
    ),
    heroSurfaces: photo(
        'home/hero/02-surfaces.jpg',
        'The same room with limewashed walls and a pale oak floor',
        '#9a8670',
    ),
    heroFurniture: photo(
        'home/hero/03-furniture.jpg',
        'The same room furnished with a linen sofa, walnut sideboard and wool rug',
        '#86705c',
    ),
    heroBudget: photo(
        'home/hero/04-budget.jpg',
        'The finished room at golden hour, every piece in place',
        '#7a6150',
    ),
    manifesto: photo(
        'home/manifesto-reading-corner.jpg',
        'A reading corner with a leather chair, floor lamp and books by a tall window',
        '#cbbba6',
    ),
    stepScan: photo(
        'home/how/01-scan.jpg',
        'A phone held up to scan the corner of a room',
        '#4a3c32',
    ),
    stepSurfaces: photo(
        'home/how/02-surfaces.jpg',
        'Plaster, oak and linen samples laid out on a table',
        '#5a4838',
    ),
    stepFurniture: photo(
        'home/how/03-furniture.jpg',
        'A sofa placed in a bright living room seen from the doorway',
        '#544233',
    ),
    stepBudget: photo(
        'home/how/04-budget.jpg',
        'A finished dining room with a set table',
        '#3f332b',
    ),
    sellerPhoto: photo(
        'home/marketplace/armchair-seller-photo.jpg',
        "A second-hand rattan armchair photographed in the seller's flat",
        '#b39b80',
    ),
    sellerPreview: photo(
        'home/marketplace/armchair-3d-preview.jpg',
        'The same armchair as a 3D model placed in a buyer’s living room',
        '#d7cbb9',
    ),
    budgetRoom: photo(
        'home/budget-living-room.jpg',
        'A living room with a linen sofa, teak sideboard and wool rug',
        '#c4b29c',
    ),
    sellers: photo(
        'home/sellers-workshop.jpg',
        'A seller photographing a restored teak sideboard in their workshop',
        '#9c8670',
    ),
    closing: photo(
        'home/closing-dining-room.jpg',
        'A calm dining room at dusk, warm light over a long oak table',
        '#5f4b3d',
    ),
    login: photo(
        'login/bedroom-morning.jpg',
        'A bedroom in soft morning light with linen bedding and a walnut bench',
        '#a8927b',
    ),
} satisfies Record<string, Photo>;

type Props = {
    photo: Photo;
    className?: string;
    /** Applied to the image (or placeholder) itself, e.g. for push-in. */
    mediaClassName?: string;
    /** Hide the filename label, for frames stacked under another. */
    quiet?: boolean;
    labelClassName?: string;
    priority?: boolean;
};

export default function PhotoFrame({
    photo,
    className,
    mediaClassName,
    quiet = false,
    labelClassName,
    priority = false,
}: Props) {
    return (
        <figure className={cn('relative overflow-hidden', className)}>
            {photo.ready ? (
                <img
                    data-photo-media
                    src={`/images/${photo.file}`}
                    alt={photo.alt}
                    loading={priority ? 'eager' : 'lazy'}
                    decoding="async"
                    className={cn('size-full object-cover', mediaClassName)}
                />
            ) : (
                <div
                    data-photo-media
                    role="img"
                    aria-label={photo.alt}
                    className={cn('size-full', mediaClassName)}
                    style={{ backgroundColor: photo.tone }}
                >
                    <div className="size-full bg-[radial-gradient(120%_90%_at_30%_20%,rgb(255_255_255/0.16),transparent_60%)]" />
                </div>
            )}
            {!photo.ready && !quiet && (
                <figcaption
                    className={cn(
                        'pointer-events-none absolute top-3 left-3 max-w-[calc(100%-1.5rem)] truncate rounded-[4px] bg-black/25 px-2 py-1 font-mono text-[10px] tracking-wide text-white/85 backdrop-blur-sm',
                        labelClassName,
                    )}
                >
                    Photo · public/images/{photo.file}
                </figcaption>
            )}
        </figure>
    );
}
