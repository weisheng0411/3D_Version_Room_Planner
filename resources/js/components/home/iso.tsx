/**
 * Isometric drawing helpers shared by the homepage story visuals.
 * Units are metres; one metre is `unit` SVG units along each axis.
 */

const unit = 40;

export const tones = {
    oak: ['#d8b48e', '#c29a74', '#a77f5d'],
    walnut: ['#a98263', '#8d6a4f', '#73553f'],
    linen: ['#fbf8f3', '#ece5da', '#dbd2c4'],
    stone: ['#e4ddd2', '#d3cabd', '#bfb5a6'],
    sage: ['#9aa785', '#83906f', '#6d785c'],
    clay: ['#c98f6b', '#b47a57', '#9a6546'],
    glow: ['#fff3dc', '#f6e2bd', '#ebcf9f'],
} as const;

export type Box = {
    x: number;
    y: number;
    z?: number;
    w: number;
    d: number;
    h: number;
    tone: keyof typeof tones;
};

export function point(x: number, y: number, z: number): [number, number] {
    return [(x - y) * 0.866 * unit, (x + y) * 0.5 * unit - z * unit];
}

function project(x: number, y: number, z: number): string {
    const [screenX, screenY] = point(x, y, z);

    return `${screenX.toFixed(1)},${screenY.toFixed(1)}`;
}

export function polygon(points: Array<[number, number, number]>): string {
    return points.map(([x, y, z]) => project(x, y, z)).join(' ');
}

export function GridLine({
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

export function BoxShape({ x, y, z = 0, w, d, h, tone }: Box) {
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
