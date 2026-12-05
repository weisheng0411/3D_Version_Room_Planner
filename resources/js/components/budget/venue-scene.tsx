import { useEffect, useState } from 'react';
import type { BudgetItem } from '@/components/budget/budget-data';
import { ringgit } from '@/components/budget/budget-data';
import { onHighlight, onSceneView } from '@/components/budget/scene-bridge';
import type { SceneView } from '@/components/budget/scene-bridge';
import { BoxShape, GridLine, point, polygon } from '@/components/home/iso';
import type { Box } from '@/components/home/iso';
import { cn } from '@/lib/utils';

/**
 * Stand-in for M2's 3D scene: an isometric event hall that answers the
 * panel's highlight and Cost View signals (see scene-bridge.ts).
 */

type SceneObject = {
    sceneId?: string;
    boxes: Box[];
    /** Where the Cost View price tag sits, when the centre is a poor spot. */
    tagAt?: [number, number, number];
};

const hallWidth = 8;
const hallDepth = 6;
const wallHeight = 3;

/** Drawn back to front. */
const objects: SceneObject[] = [
    {
        sceneId: 'backdrop',
        boxes: [
            { x: 2, y: 0, z: 0.5, w: 4, d: 0.12, h: 2, tone: 'linen' },
            { x: 2, y: 0, z: 2.5, w: 4, d: 0.12, h: 0.28, tone: 'clay' },
        ],
    },
    {
        sceneId: 'speakers',
        boxes: [{ x: 0.5, y: 0.3, w: 0.55, d: 0.55, h: 1.5, tone: 'walnut' }],
    },
    {
        sceneId: 'stage',
        boxes: [{ x: 1.6, y: 0, w: 4.8, d: 2, h: 0.5, tone: 'oak' }],
        tagAt: [5.4, 1.5, 0.85],
    },
    {
        sceneId: 'mics',
        boxes: [
            { x: 3.95, y: 1.3, z: 0.5, w: 0.06, d: 0.06, h: 1, tone: 'stone' },
            {
                x: 3.92,
                y: 1.27,
                z: 1.5,
                w: 0.12,
                d: 0.12,
                h: 0.12,
                tone: 'walnut',
            },
        ],
    },
    {
        sceneId: 'flowers',
        boxes: [
            { x: 1.75, y: 2.1, w: 0.45, d: 0.4, h: 0.3, tone: 'clay' },
            { x: 1.7, y: 2.05, z: 0.3, w: 0.55, d: 0.5, h: 0.3, tone: 'sage' },
            { x: 5.8, y: 2.1, w: 0.45, d: 0.4, h: 0.3, tone: 'clay' },
            { x: 5.75, y: 2.05, z: 0.3, w: 0.55, d: 0.5, h: 0.3, tone: 'sage' },
        ],
        tagAt: [1.95, 2.3, 1],
    },
    {
        sceneId: 'lights',
        boxes: [
            { x: 1, y: 3.2, w: 0.08, d: 0.08, h: 2.4, tone: 'walnut' },
            {
                x: 0.88,
                y: 3.08,
                z: 2.4,
                w: 0.32,
                d: 0.32,
                h: 0.24,
                tone: 'glow',
            },
        ],
    },
    {
        boxes: [3, 3.9, 4.8].flatMap((y) =>
            [2.2, 3.1, 4, 4.9, 5.8].map((x): Box => ({
                x,
                y,
                w: 0.45,
                d: 0.45,
                h: 0.45,
                tone: 'linen',
            })),
        ),
    },
    {
        sceneId: 'speakers',
        boxes: [{ x: 6.95, y: 0.3, w: 0.55, d: 0.55, h: 1.5, tone: 'walnut' }],
    },
    {
        sceneId: 'lights',
        boxes: [
            { x: 7, y: 3.2, w: 0.08, d: 0.08, h: 2.4, tone: 'walnut' },
            {
                x: 6.88,
                y: 3.08,
                z: 2.4,
                w: 0.32,
                d: 0.32,
                h: 0.24,
                tone: 'glow',
            },
        ],
    },
    {
        sceneId: 'arch',
        boxes: [
            { x: 7.4, y: 4.3, w: 0.3, d: 0.3, h: 2.1, tone: 'clay' },
            { x: 7.4, y: 5.4, w: 0.3, d: 0.3, h: 2.1, tone: 'clay' },
            { x: 7.4, y: 4.3, z: 2.1, w: 0.3, d: 1.4, h: 0.3, tone: 'glow' },
        ],
    },
];

function footprint(boxes: Box[]): string {
    const minX = Math.min(...boxes.map((box) => box.x));
    const minY = Math.min(...boxes.map((box) => box.y));
    const maxX = Math.max(...boxes.map((box) => box.x + box.w));
    const maxY = Math.max(...boxes.map((box) => box.y + box.d));
    const pad = 0.15;

    return polygon([
        [minX - pad, minY - pad, 0],
        [maxX + pad, minY - pad, 0],
        [maxX + pad, maxY + pad, 0],
        [minX - pad, maxY + pad, 0],
    ]);
}

function tagAnchor({ boxes, tagAt }: SceneObject): [number, number] {
    if (tagAt) {
        return point(...tagAt);
    }

    const top = Math.max(...boxes.map((box) => (box.z ?? 0) + box.h));
    const centerX =
        boxes.reduce((sum, box) => sum + box.x + box.w / 2, 0) / boxes.length;
    const centerY =
        boxes.reduce((sum, box) => sum + box.y + box.d / 2, 0) / boxes.length;

    return point(centerX, centerY, top + 0.35);
}

type Props = {
    items: BudgetItem[];
    className?: string;
};

export default function VenueScene({ items, className }: Props) {
    const [highlighted, setHighlighted] = useState<string | null>(null);
    const [view, setView] = useState<SceneView>('design');

    useEffect(() => {
        const stopHighlight = onHighlight(setHighlighted);
        const stopView = onSceneView(setView);

        return () => {
            stopHighlight();
            stopView();
        };
    }, []);

    const costs = new Map<string, number>();

    for (const item of items) {
        if (item.sceneId && item.price !== null) {
            costs.set(
                item.sceneId,
                (costs.get(item.sceneId) ?? 0) + item.price,
            );
        }
    }

    const maxCost = Math.max(1, ...costs.values());
    const isCost = view === 'cost';
    const labelled = new Set<string>();
    const gridLines = Array.from({ length: hallWidth - 1 }, (_, i) => i + 1);

    return (
        <svg
            viewBox="-230 -150 530 440"
            className={cn('overflow-visible', className)}
            role="img"
            aria-label="Event hall with a stage, speakers, lights, flowers, a balloon arch and rows of chairs"
        >
            <ellipse
                cx="35"
                cy="292"
                rx="260"
                ry="20"
                fill="#1c1917"
                opacity="0.06"
            />
            <polygon
                fill="#efe9df"
                points={polygon([
                    [0, 0, 0],
                    [0, hallDepth, 0],
                    [0, hallDepth, wallHeight],
                    [0, 0, wallHeight],
                ])}
            />
            <polygon
                fill="#e4dbcd"
                points={polygon([
                    [0, 0, 0],
                    [hallWidth, 0, 0],
                    [hallWidth, 0, wallHeight],
                    [0, 0, wallHeight],
                ])}
            />
            <polygon
                fill="#e7d8c3"
                points={polygon([
                    [0, 0, 0],
                    [hallWidth, 0, 0],
                    [hallWidth, hallDepth, 0],
                    [0, hallDepth, 0],
                ])}
            />
            <g stroke="#c2410c" strokeOpacity={0.12} strokeWidth={0.8}>
                {gridLines.map((line) => (
                    <GridLine
                        key={line}
                        from={[line, 0]}
                        to={[line, hallDepth]}
                    />
                ))}
                {gridLines.slice(0, hallDepth - 1).map((line) => (
                    <GridLine
                        key={`y${line}`}
                        from={[0, line]}
                        to={[hallWidth, line]}
                    />
                ))}
            </g>

            {objects.map((object, index) => {
                const cost = object.sceneId
                    ? costs.get(object.sceneId)
                    : undefined;
                const isDimmed =
                    (highlighted !== null && object.sceneId !== highlighted) ||
                    (isCost && cost === undefined);
                const isLit =
                    highlighted !== null && object.sceneId === highlighted;

                return (
                    <g key={index} data-scene-id={object.sceneId}>
                        {cost !== undefined && (
                            <polygon
                                points={footprint(object.boxes)}
                                fill="#c2410c"
                                className="transition-opacity duration-300 ease-out motion-reduce:transition-none"
                                opacity={
                                    isCost ? 0.12 + 0.55 * (cost / maxCost) : 0
                                }
                            />
                        )}
                        {isLit && (
                            <polygon
                                points={footprint(object.boxes)}
                                fill="none"
                                stroke="#c2410c"
                                strokeWidth={1.5}
                            />
                        )}
                        <g
                            className="transition-opacity duration-200 ease-out motion-reduce:transition-none"
                            opacity={isDimmed ? 0.3 : 1}
                        >
                            {object.boxes.map((box, boxIndex) => (
                                <BoxShape key={boxIndex} {...box} />
                            ))}
                        </g>
                    </g>
                );
            })}

            <g
                opacity={isCost ? 1 : 0}
                className="pointer-events-none transition-opacity duration-300 ease-out motion-reduce:transition-none"
            >
                {objects.map((object, index) => {
                    const cost = object.sceneId
                        ? costs.get(object.sceneId)
                        : undefined;

                    if (
                        cost === undefined ||
                        object.sceneId === undefined ||
                        labelled.has(object.sceneId)
                    ) {
                        return null;
                    }

                    labelled.add(object.sceneId);
                    const [tagX, tagY] = tagAnchor(object);

                    return (
                        <g key={index} transform={`translate(${tagX} ${tagY})`}>
                            <rect
                                x={-27}
                                y={-11}
                                width={54}
                                height={18}
                                rx={9}
                                fill="#ffffff"
                                stroke="#1c1917"
                                strokeOpacity={0.08}
                            />
                            <text
                                x={0}
                                y={2}
                                textAnchor="middle"
                                fontSize={8.5}
                                fontWeight={600}
                                fill={cost === maxCost ? '#c2410c' : '#1c1917'}
                                style={{ fontVariantNumeric: 'tabular-nums' }}
                            >
                                {ringgit(cost)}
                            </text>
                        </g>
                    );
                })}
            </g>
        </svg>
    );
}
