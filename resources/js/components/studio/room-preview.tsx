import { useEffect, useRef } from 'react';
import { EditorScene } from '@/lib/three/editor-scene';
import { cn } from '@/lib/utils';
import type { FloorPlan, RoomStyle } from '@/types';

type Props = {
    length: number;
    width: number;
    height: number;
    style: RoomStyle;
    /** The room's shape, when it is not a plain rectangle. */
    plan?: FloorPlan | null;
    className?: string;
};

const noop = () => {};

/**
 * A live 3D look at the room being set up, using the editor's own scene so
 * it matches what the editor will show. Rebuilt shortly after a change, so
 * typing a number does not rebuild it on every key.
 */
export default function RoomPreview({
    length,
    width,
    height,
    style,
    plan = null,
    className,
}: Props) {
    const hostRef = useRef<HTMLDivElement>(null);
    const key = JSON.stringify({ length, width, height, style, plan });

    useEffect(() => {
        const host = hostRef.current;

        if (!host || !(length > 0 && width > 0 && height > 0)) {
            return;
        }

        let scene: EditorScene | null = null;
        const timer = window.setTimeout(() => {
            scene = new EditorScene(
                host,
                { kind: 'dimensions', length, width, height, style, plan },
                {
                    onSelect: noop,
                    onChange: noop,
                    onRoom: noop,
                    onPieceError: noop,
                },
            );
        }, 250);

        return () => {
            window.clearTimeout(timer);
            scene?.dispose();
        };
        // The key covers every value the scene is built from.
    }, [key]);

    return (
        <div
            ref={hostRef}
            className={cn(
                'relative overflow-hidden rounded-[6px] bg-sand ring-1 ring-hairline ring-inset',
                className,
            )}
            role="img"
            aria-label={`3D preview of a ${length} by ${width} metre room`}
        />
    );
}
