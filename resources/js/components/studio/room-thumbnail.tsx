import { cn } from '@/lib/utils';
import type { DesignProject } from '@/types';

type Props = {
    length: number;
    width: number;
    footprints: DesignProject['footprints'];
    className?: string;
};

/**
 * A top-down floor plan drawn to scale from the room size, with every placed
 * piece as its real footprint. Positions are metres from the room centre.
 */
export default function RoomThumbnail({
    length,
    width,
    footprints,
    className,
}: Props) {
    const pad = Math.max(length, width) * 0.12;
    const grid = Array.from(
        { length: Math.floor(length) + 1 },
        (_, metre) => metre - length / 2,
    );
    const gridZ = Array.from(
        { length: Math.floor(width) + 1 },
        (_, metre) => metre - width / 2,
    );

    return (
        <svg
            viewBox={`${-length / 2 - pad} ${-width / 2 - pad} ${length + pad * 2} ${width + pad * 2}`}
            className={cn('size-full', className)}
            role="img"
            aria-label={`Floor plan, ${length} by ${width} metres, ${footprints.length} pieces`}
        >
            <rect
                x={-length / 2}
                y={-width / 2}
                width={length}
                height={width}
                className="fill-paper stroke-espresso"
                strokeWidth={Math.max(length, width) * 0.012}
            />
            {grid.map((x) => (
                <line
                    key={`x${x}`}
                    x1={x}
                    x2={x}
                    y1={-width / 2}
                    y2={width / 2}
                    className="stroke-espresso/10"
                    strokeWidth={0.015}
                />
            ))}
            {gridZ.map((z) => (
                <line
                    key={`z${z}`}
                    y1={z}
                    y2={z}
                    x1={-length / 2}
                    x2={length / 2}
                    className="stroke-espresso/10"
                    strokeWidth={0.015}
                />
            ))}
            {footprints.map((piece) => (
                <rect
                    key={piece.id}
                    x={piece.x - piece.length / 2}
                    y={piece.z - piece.width / 2}
                    width={piece.length}
                    height={piece.width}
                    rx={0.03}
                    transform={`rotate(${-piece.rotation} ${piece.x} ${piece.z})`}
                    className="fill-brand/75 stroke-brand-strong"
                    strokeWidth={0.02}
                />
            ))}
        </svg>
    );
}
