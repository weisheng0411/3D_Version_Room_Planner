import { useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import { FieldError } from '@/components/site/site-field';
import {
    CELL,
    cellRect,
    fitPlan,
    floorArea,
    fullPlan,
    gridSize,
    isConnected,
    isFloor,
    isRectangle,
    lShape,
    setCell,
    wallSegments,
} from '@/lib/floor-plan';
import { cn } from '@/lib/utils';
import type { FloorPlan } from '@/types';

type Corner = 'back_left' | 'back_right' | 'front_left' | 'front_right';

const PRESETS: { key: 'rectangle' | Corner; label: string; cut: string }[] = [
    { key: 'rectangle', label: 'Rectangle', cut: '' },
    {
        key: 'back_left',
        label: 'L-shape, back-left corner cut out',
        cut: 'M0 0h6v6H0z',
    },
    {
        key: 'back_right',
        label: 'L-shape, back-right corner cut out',
        cut: 'M6 0h6v6H6z',
    },
    {
        key: 'front_left',
        label: 'L-shape, front-left corner cut out',
        cut: 'M0 6h6v6H0z',
    },
    {
        key: 'front_right',
        label: 'L-shape, front-right corner cut out',
        cut: 'M6 6h6v6H6z',
    },
];

type Props = {
    length: number;
    width: number;
    /** Null is a plain rectangle. */
    value: FloorPlan | null;
    onChange: (plan: FloorPlan | null) => void;
    error?: string;
};

/**
 * Draw the room's shape on a grid of half-metre squares: tap or drag to
 * add or remove floor, or start from a rectangle or an L. Seen from above,
 * with the back wall (the one facing you in a photo) at the top.
 */
export default function FloorPlanGrid({
    length,
    width,
    value,
    onChange,
    error,
}: Props) {
    const plan = fitPlan(value, length, width);
    const { columns, rows } = gridSize(length, width);
    const svg = useRef<SVGSVGElement>(null);
    const [painting, setPainting] = useState<boolean | null>(null);
    const lastCell = useRef<string | null>(null);
    const connected = isConnected(plan);
    const pad = CELL * 0.9;
    const stroke = Math.max(length, width) * 0.008;

    function emit(next: FloorPlan) {
        onChange(isRectangle(next) ? null : next);
    }

    function cellAt(event: PointerEvent<SVGSVGElement>) {
        const element = svg.current;
        const matrix = element?.getScreenCTM();

        if (!element || !matrix) {
            return null;
        }

        const point = new DOMPoint(
            event.clientX,
            event.clientY,
        ).matrixTransform(matrix.inverse());
        const column = Math.floor((point.x + length / 2) / CELL);
        const row = Math.floor((point.y + width / 2) / CELL);

        return column >= 0 && column < columns && row >= 0 && row < rows
            ? { row, column }
            : null;
    }

    function paint(row: number, column: number, floor: boolean) {
        const key = `${row},${column}`;

        if (lastCell.current === key) {
            return;
        }

        lastCell.current = key;

        if (isFloor(plan, row, column) !== floor) {
            emit(setCell(plan, row, column, floor));
        }
    }

    function applyPreset(key: (typeof PRESETS)[number]['key']) {
        emit(
            key === 'rectangle'
                ? fullPlan(length, width)
                : lShape(length, width, key),
        );
    }

    const walls = wallSegments(plan, length, width);
    const area = floorArea(plan, length, width);

    return (
        <div className="grid gap-3" data-test="floor-plan-grid">
            <p className="text-sm font-medium text-espresso">Room shape</p>
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div
                    role="group"
                    aria-label="Start from a shape"
                    className="flex gap-1.5"
                >
                    {PRESETS.map((preset) => (
                        <button
                            key={preset.key}
                            type="button"
                            onClick={() => applyPreset(preset.key)}
                            aria-label={preset.label}
                            title={preset.label}
                            className="grid size-9 place-items-center rounded-[6px] border border-hairline bg-paper text-espresso transition-colors hover:border-espresso/40"
                            data-test={`floor-plan-${preset.key}`}
                        >
                            <svg
                                viewBox="-1 -1 14 14"
                                className="size-5"
                                aria-hidden="true"
                            >
                                <path
                                    d="M0 0h12v12H0z"
                                    className="fill-espresso/15 stroke-espresso"
                                    strokeWidth={1.2}
                                />
                                {preset.cut && (
                                    <path
                                        d={preset.cut}
                                        className="fill-paper"
                                    />
                                )}
                            </svg>
                        </button>
                    ))}
                </div>
                <p className="text-xs text-umber tabular-nums">
                    Floor {area.toFixed(1)} m² · each square 50 cm
                </p>
            </div>

            <div className="grid gap-1.5 rounded-[6px] border border-hairline bg-sand/60 p-3">
                <p className="text-center font-mono text-[10px] tracking-[0.16em] text-umber uppercase">
                    Back wall
                </p>
                <svg
                    ref={svg}
                    viewBox={`${-length / 2 - pad} ${-width / 2 - pad} ${length + pad * 2} ${width + pad * 2}`}
                    className="aspect-[4/3] w-full cursor-crosshair touch-none select-none"
                    role="img"
                    aria-label={`Floor plan, ${length} by ${width} metres. Tap or drag squares to add or remove floor.`}
                    onPointerDown={(event) => {
                        const cell = cellAt(event);

                        if (!cell) {
                            return;
                        }

                        event.currentTarget.setPointerCapture(event.pointerId);
                        const floor = !isFloor(plan, cell.row, cell.column);
                        setPainting(floor);
                        lastCell.current = null;
                        paint(cell.row, cell.column, floor);
                    }}
                    onPointerMove={(event) => {
                        const cell = painting === null ? null : cellAt(event);

                        if (cell && painting !== null) {
                            paint(cell.row, cell.column, painting);
                        }
                    }}
                    onPointerUp={() => setPainting(null)}
                    onPointerCancel={() => setPainting(null)}
                >
                    {plan.rows.map((line, row) =>
                        Array.from({ length: line.length }, (_, column) => {
                            const rect = cellRect(row, column, length, width);
                            const floor = isFloor(plan, row, column);

                            return (
                                <rect
                                    key={`${row},${column}`}
                                    x={rect.minX}
                                    y={rect.minZ}
                                    width={rect.maxX - rect.minX}
                                    height={rect.maxZ - rect.minZ}
                                    className={cn(
                                        'transition-colors',
                                        floor
                                            ? 'fill-paper stroke-espresso/15 hover:fill-brand/10'
                                            : 'fill-transparent stroke-espresso/10 hover:fill-espresso/5',
                                    )}
                                    strokeWidth={stroke / 2}
                                    strokeDasharray={
                                        floor
                                            ? undefined
                                            : `${CELL / 8} ${CELL / 8}`
                                    }
                                />
                            );
                        }),
                    )}
                    {walls.map((wall) => (
                        <line
                            key={`${wall.axis}${wall.at}${wall.from}`}
                            x1={wall.axis === 'x' ? wall.from : wall.at}
                            x2={wall.axis === 'x' ? wall.to : wall.at}
                            y1={wall.axis === 'x' ? wall.at : wall.from}
                            y2={wall.axis === 'x' ? wall.at : wall.to}
                            className="pointer-events-none stroke-espresso"
                            strokeWidth={stroke * 1.6}
                            strokeLinecap="square"
                        />
                    ))}
                </svg>
                <p className="text-center font-mono text-[10px] tracking-[0.16em] text-umber uppercase">
                    Front · where you stand
                </p>
            </div>

            <p className="text-xs text-umber">
                Tap or drag over squares to add or remove floor, so the plan
                matches your room: an L, an alcove, a nook.
            </p>
            {!connected && (
                <p role="alert" className="text-sm text-warning">
                    Some floor squares don’t join the rest. Connect them or
                    remove them.
                </p>
            )}
            <FieldError id="floor_plan-error" message={error} />
        </div>
    );
}
