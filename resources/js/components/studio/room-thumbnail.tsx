import { useId } from 'react';
import { floorRects, wallSegments } from '@/lib/floor-plan';
import { cn } from '@/lib/utils';
import type { DesignProject, FloorPlan } from '@/types';

type Props = {
    length: number;
    width: number;
    footprints: DesignProject['footprints'];
    /** The room's shape, when it is not a plain rectangle. */
    plan?: FloorPlan | null;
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
    plan = null,
    className,
}: Props) {
    const clipId = useId();
    const floor = floorRects(plan, length, width);
    const walls = plan ? wallSegments(plan, length, width) : [];
    const stroke = Math.max(length, width) * 0.012;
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
            <clipPath id={clipId}>
                {floor.map((part) => (
                    <rect
                        key={`${part.minX},${part.minZ}`}
                        x={part.minX}
                        y={part.minZ}
                        width={part.maxX - part.minX}
                        height={part.maxZ - part.minZ}
                    />
                ))}
            </clipPath>
            {plan ? (
                floor.map((part) => (
                    <rect
                        key={`${part.minX},${part.minZ}`}
                        x={part.minX}
                        y={part.minZ}
                        width={part.maxX - part.minX}
                        height={part.maxZ - part.minZ}
                        className="fill-paper"
                    />
                ))
            ) : (
                <rect
                    x={-length / 2}
                    y={-width / 2}
                    width={length}
                    height={width}
                    className="fill-paper stroke-espresso"
                    strokeWidth={stroke}
                />
            )}
            <g clipPath={`url(#${clipId})`}>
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
            </g>
            {walls.map((wall) => (
                <line
                    key={`${wall.axis}${wall.at}${wall.from}`}
                    x1={wall.axis === 'x' ? wall.from : wall.at}
                    x2={wall.axis === 'x' ? wall.to : wall.at}
                    y1={wall.axis === 'x' ? wall.at : wall.from}
                    y2={wall.axis === 'x' ? wall.at : wall.to}
                    className="stroke-espresso"
                    strokeWidth={stroke}
                    strokeLinecap="square"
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
