import { Box, TriangleAlert } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Dimensions } from '@/lib/three/fit-model';
import { snapshot } from '@/lib/three/snapshot';
import { cn } from '@/lib/utils';

type Props = {
    url: string | null;
    size: Dimensions;
    alt: string;
    className?: string;
};

/** A still render of the product's own 3D model, made in the browser. */
export default function ModelThumbnail({ url, size, alt, className }: Props) {
    const [state, setState] = useState<{
        for: string | null;
        image: string | null;
        failed: boolean;
    }>({ for: null, image: null, failed: false });

    useEffect(() => {
        if (!url) {
            return;
        }

        let isCurrent = true;
        snapshot(url, size)
            .then((image) => {
                if (isCurrent) {
                    setState({ for: url, image, failed: false });
                }
            })
            .catch(() => {
                if (isCurrent) {
                    setState({ for: url, image: null, failed: true });
                }
            });

        return () => {
            isCurrent = false;
        };
    }, [url, size.length, size.width, size.height]);

    const image = state.for === url ? state.image : null;
    const failed = state.for === url && state.failed;

    return (
        <div
            className={cn(
                'relative grid place-items-center overflow-hidden bg-backdrop',
                className,
            )}
        >
            {image ? (
                <img
                    src={image}
                    alt={alt}
                    className="size-full animate-panel-in object-contain motion-reduce:animate-none"
                />
            ) : !url || failed ? (
                <span className="grid justify-items-center gap-1.5 px-3 text-center text-xs text-umber/80">
                    <TriangleAlert className="size-5" aria-hidden="true" />
                    {url ? 'Model could not be shown' : 'No 3D model'}
                </span>
            ) : (
                <span className="grid justify-items-center gap-1.5 text-xs text-umber/70">
                    <Box
                        className="size-5 animate-pulse motion-reduce:animate-none"
                        aria-hidden="true"
                    />
                    Rendering…
                </span>
            )}
        </div>
    );
}
