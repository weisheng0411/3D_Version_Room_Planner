import { cn } from '@/lib/utils';

/**
 * Isometric bedroom used by the homepage story. Every animated layer
 * carries a data attribute so the pinned timeline can target it.
 */

export type StoryStage = 1 | 2 | 3;

type Box = {
    x: number;
    y: number;
    z?: number;
    w: number;
    d: number;
    h: number;
    tone: keyof typeof tones;
};

export type FurniturePiece = {
    id: string;
    name: string;
    price: string;
    boxes: Box[];
};

const unit = 40;
const roomSize = 6;
const wallHeight = 2.6;

const tones = {
    oak: ['#d8b48e', '#c29a74', '#a77f5d'],
    walnut: ['#a98263', '#8d6a4f', '#73553f'],
    linen: ['#fbf8f3', '#ece5da', '#dbd2c4'],
    stone: ['#e4ddd2', '#d3cabd', '#bfb5a6'],
    sage: ['#9aa785', '#83906f', '#6d785c'],
    clay: ['#c98f6b', '#b47a57', '#9a6546'],
    glow: ['#fff3dc', '#f6e2bd', '#ebcf9f'],
} as const;

function point(x: number, y: number, z: number): [number, number] {
    return [(x - y) * 0.866 * unit, (x + y) * 0.5 * unit - z * unit];
}

function project(x: number, y: number, z: number): string {
    const [screenX, screenY] = point(x, y, z);

    return `${screenX.toFixed(1)},${screenY.toFixed(1)}`;
}

function GridLine({
    from,
    to,
}: {
    from: [number, number];
    to: [number, number];
}) {
    const [x1, y1] = point(from[0], from[1], 0);
    const [x2, y2] = point(to[0], to[1], 0);

    return <line x1={x1} y1={y1} x2={x2} y2={y2} />;
}

function polygon(points: Array<[number, number, number]>): string {
    return points.map(([x, y, z]) => project(x, y, z)).join(' ');
}

function BoxShape({ x, y, z = 0, w, d, h, tone }: Box) {
    const [top, left, right] = tones[tone];
    const z1 = z + h;

    return (
        <g>
            <polygon
                fill={left}
                points={polygon([
                    [x, y + d, z],
                    [x + w, y + d, z],
                    [x + w, y + d, z1],
                    [x, y + d, z1],
                ])}
            />
            <polygon
                fill={right}
                points={polygon([
                    [x + w, y, z],
                    [x + w, y + d, z],
                    [x + w, y + d, z1],
                    [x + w, y, z1],
                ])}
            />
            <polygon
                fill={top}
                points={polygon([
                    [x, y, z1],
                    [x + w, y, z1],
                    [x + w, y + d, z1],
                    [x, y + d, z1],
                ])}
            />
        </g>
    );
}

/** Drawn back to front so nearer pieces cover farther ones. */
export const furniture: FurniturePiece[] = [
    {
        id: 'rug',
        name: 'Wool rug',
        price: 'RM 220',
        boxes: [{ x: 1.8, y: 2.6, w: 3, d: 2.4, h: 0.03, tone: 'stone' }],
    },
    {
        id: 'plant',
        name: 'Fiddle-leaf fig',
        price: 'RM 45',
        boxes: [
            { x: 0.2, y: 0.15, w: 0.45, d: 0.45, h: 0.45, tone: 'clay' },
            { x: 0.12, y: 0.07, z: 0.45, w: 0.6, d: 0.6, h: 0.9, tone: 'sage' },
        ],
    },
    {
        id: 'wardrobe',
        name: 'Oak wardrobe',
        price: 'RM 899',
        boxes: [{ x: 0, y: 0.9, w: 0.7, d: 1.8, h: 2.15, tone: 'oak' }],
    },
    {
        id: 'bed',
        name: 'Queen bed frame',
        price: 'RM 1,299',
        boxes: [
            { x: 2.2, y: 0, w: 2, d: 0.16, h: 1.15, tone: 'walnut' },
            { x: 2.2, y: 0.16, w: 2, d: 2.7, h: 0.32, tone: 'walnut' },
            {
                x: 2.28,
                y: 0.2,
                z: 0.32,
                w: 1.84,
                d: 2.6,
                h: 0.24,
                tone: 'linen',
            },
            {
                x: 2.4,
                y: 0.3,
                z: 0.56,
                w: 0.75,
                d: 0.42,
                h: 0.14,
                tone: 'linen',
            },
            {
                x: 3.25,
                y: 0.3,
                z: 0.56,
                w: 0.75,
                d: 0.42,
                h: 0.14,
                tone: 'linen',
            },
            {
                x: 2.28,
                y: 1.6,
                z: 0.56,
                w: 1.84,
                d: 1.2,
                h: 0.05,
                tone: 'stone',
            },
        ],
    },
    {
        id: 'nightstand',
        name: 'Bedside table',
        price: 'RM 149',
        boxes: [{ x: 4.45, y: 0.05, w: 0.6, d: 0.5, h: 0.55, tone: 'oak' }],
    },
    {
        id: 'lamp',
        name: 'Table lamp',
        price: 'RM 79',
        boxes: [
            {
                x: 4.66,
                y: 0.2,
                z: 0.55,
                w: 0.16,
                d: 0.16,
                h: 0.32,
                tone: 'walnut',
            },
            {
                x: 4.56,
                y: 0.1,
                z: 0.87,
                w: 0.36,
                d: 0.36,
                h: 0.26,
                tone: 'glow',
            },
        ],
    },
    {
        id: 'desk',
        name: 'Writing desk',
        price: 'RM 459',
        boxes: [
            { x: 0, y: 3.5, w: 0.08, d: 1.5, h: 0.72, tone: 'walnut' },
            { x: 0.62, y: 3.5, w: 0.08, d: 0.08, h: 0.72, tone: 'walnut' },
            { x: 0.62, y: 4.92, w: 0.08, d: 0.08, h: 0.72, tone: 'walnut' },
            { x: 0, y: 3.5, z: 0.72, w: 0.7, d: 1.5, h: 0.06, tone: 'oak' },
        ],
    },
    {
        id: 'chair',
        name: 'Desk chair',
        price: 'RM 189',
        boxes: [
            { x: 1.05, y: 3.95, w: 0.48, d: 0.48, h: 0.45, tone: 'linen' },
            {
                x: 1.47,
                y: 3.95,
                z: 0.45,
                w: 0.08,
                d: 0.48,
                h: 0.5,
                tone: 'linen',
            },
        ],
    },
];

export const sampleTotal = 'RM 3,339';

function RoomShell({ stage }: { stage: StoryStage }) {
    const gridLines = Array.from({ length: roomSize - 1 }, (_, i) => i + 1);

    return (
        <g data-room>
            <polygon
                data-floor
                fill="#e7d8c3"
                points={polygon([
                    [0, 0, 0],
                    [roomSize, 0, 0],
                    [roomSize, roomSize, 0],
                    [0, roomSize, 0],
                ])}
            />
            <g
                data-grid
                stroke="var(--story-accent)"
                strokeOpacity={0.35}
                opacity={stage === 2 ? 1 : 0.35}
                strokeWidth={0.8}
            >
                {gridLines.map((line) => (
                    <g key={line}>
                        <GridLine from={[line, 0]} to={[line, roomSize]} />
                        <GridLine from={[0, line]} to={[roomSize, line]} />
                    </g>
                ))}
            </g>
            <g data-wall>
                <polygon
                    fill="#efe9df"
                    points={polygon([
                        [0, 0, 0],
                        [0, roomSize, 0],
                        [0, roomSize, wallHeight],
                        [0, 0, wallHeight],
                    ])}
                />
                <polygon
                    fill="#fbf8f2"
                    fillOpacity={0.9}
                    points={polygon([
                        [0, 3.6, 0.9],
                        [0, 5.2, 0.9],
                        [0, 5.2, 2.2],
                        [0, 3.6, 2.2],
                    ])}
                />
            </g>
            <g data-wall>
                <polygon
                    fill="#e4dbcd"
                    points={polygon([
                        [0, 0, 0],
                        [roomSize, 0, 0],
                        [roomSize, 0, wallHeight],
                        [0, 0, wallHeight],
                    ])}
                />
            </g>
            <polyline
                data-outline
                fill="none"
                stroke="var(--story-accent)"
                opacity={stage === 2 ? 0.9 : 0}
                strokeWidth={1.2}
                points={polygon([
                    [0, roomSize, wallHeight],
                    [0, 0, wallHeight],
                    [roomSize, 0, wallHeight],
                ])}
            />
        </g>
    );
}

function PhotoPlaceholder() {
    return (
        <svg
            viewBox="0 0 400 300"
            className="block size-full"
            preserveAspectRatio="xMidYMid slice"
        >
            <rect width="400" height="300" fill="#ece5da" />
            <polygon points="0,0 400,0 330,70 70,70" fill="#f3eee6" />
            <polygon points="70,70 330,70 330,215 70,215" fill="#e6ddd0" />
            <polygon points="0,0 70,70 70,215 0,300" fill="#ddd3c4" />
            <polygon points="400,0 330,70 330,215 400,300" fill="#d8cdbd" />
            <polygon points="0,300 70,215 330,215 400,300" fill="#cdb89c" />
            <rect x="150" y="92" width="100" height="88" fill="#faf7f1" />
            <rect
                x="150"
                y="92"
                width="100"
                height="88"
                fill="none"
                stroke="#d6cab8"
                strokeWidth="3"
            />
            <line
                x1="200"
                y1="92"
                x2="200"
                y2="180"
                stroke="#d6cab8"
                strokeWidth="2"
            />
            <polygon
                points="150,180 250,180 290,240 110,240"
                fill="#fbf3e4"
                opacity="0.55"
            />
        </svg>
    );
}

type Props = {
    /** Static stage to draw. Omit for the pinned timeline, which animates every layer. */
    stage?: StoryStage;
    className?: string;
};

export default function StoryRoom({ stage, className }: Props) {
    const isAnimated = stage === undefined;
    const shown = stage ?? 3;
    const showRoom = isAnimated || shown >= 2;
    const showFurniture = isAnimated || shown === 3;

    return (
        <div
            className={cn('relative w-full', className)}
            style={{ ['--story-accent' as string]: '#c2410c' }}
        >
            <div className="relative aspect-[5/4] w-full">
                {showRoom && (
                    <svg
                        viewBox="-225 -150 500 400"
                        className="absolute inset-0 size-full overflow-visible"
                        role="img"
                        aria-label={
                            showFurniture
                                ? 'A 3D bedroom furnished with a bed, wardrobe, desk, chair, rug, lamp and plant'
                                : 'An empty 3D room with a floor grid'
                        }
                    >
                        <ellipse
                            cx="0"
                            cy="250"
                            rx="230"
                            ry="18"
                            fill="#1c1917"
                            opacity="0.06"
                        />
                        <RoomShell stage={isAnimated ? 3 : shown} />
                        {showFurniture &&
                            furniture.map((piece) => (
                                <g key={piece.id} data-piece={piece.id}>
                                    {piece.boxes.map((box, index) => (
                                        <BoxShape key={index} {...box} />
                                    ))}
                                </g>
                            ))}
                    </svg>
                )}

                {(isAnimated || shown < 3) && (
                    <div
                        data-photo
                        className={cn(
                            'absolute top-[5%] left-[4%] w-[92%] origin-top-left overflow-hidden rounded-2xl bg-white p-2 shadow-[0_30px_60px_-30px_rgb(68_48_30/0.45)] ring-1 ring-stone-900/5',
                            shown === 2 && !isAnimated && 'scale-[0.24]',
                        )}
                    >
                        <div className="relative aspect-[4/3] overflow-hidden rounded-xl">
                            <PhotoPlaceholder />
                            <div
                                data-scan
                                className="pointer-events-none absolute inset-0 opacity-0"
                            >
                                <div className="h-px w-full bg-[#c2410c] shadow-[0_0_24px_4px_rgb(194_65_12/0.35)]" />
                            </div>
                            <span className="absolute top-3 left-3 rounded-full bg-white/85 px-2.5 py-1 font-mono text-[10px] tracking-[0.14em] text-stone-500 uppercase">
                                Placeholder photo
                            </span>
                        </div>
                    </div>
                )}
            </div>

            {showFurniture && (
                <div
                    data-receipt
                    className="mt-4 w-full rounded-2xl bg-white/85 p-4 text-xs shadow-[0_24px_50px_-28px_rgb(68_48_30/0.5)] ring-1 ring-stone-900/5 backdrop-blur-md sm:absolute sm:right-0 sm:bottom-0 sm:mt-0 sm:w-52"
                >
                    <p className="mb-2.5 flex items-center justify-between font-mono text-[10px] tracking-[0.14em] text-stone-400 uppercase">
                        <span>This room</span>
                        <span>Sample prices</span>
                    </p>
                    <ul className="grid gap-1.5">
                        {furniture.map((piece) => (
                            <li
                                key={piece.id}
                                data-row={piece.id}
                                className="flex justify-between gap-3 text-stone-600"
                            >
                                <span className="truncate">{piece.name}</span>
                                <span className="text-stone-900 tabular-nums">
                                    {piece.price}
                                </span>
                            </li>
                        ))}
                    </ul>
                    <p
                        data-total
                        className="mt-3 flex justify-between border-t border-stone-900/10 pt-2.5 font-medium text-stone-900"
                    >
                        <span>Sample total</span>
                        <span className="text-[#c2410c] tabular-nums">
                            {sampleTotal}
                        </span>
                    </p>
                </div>
            )}
        </div>
    );
}
