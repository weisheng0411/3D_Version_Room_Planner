import { Link } from '@inertiajs/react';
import type { CSSProperties } from 'react';
import AppLogoIcon from '@/components/app-logo-icon';
import LoginPanel, { riseIn } from '@/components/login/login-panel';
import RoomCanvas from '@/components/login/room-canvas';
import { cn } from '@/lib/utils';
import { home } from '@/routes';

export type LoginDesignProps = {
    status?: string;
    canResetPassword: boolean;
};

type Tone = {
    brand: string;
    brandMark: string;
    eyebrow: string;
    strong: string;
    soft: string;
    body: string;
};

const gridStyle = (color: string, size = 56): CSSProperties => ({
    backgroundImage: `linear-gradient(to right, ${color} 1px, transparent 1px), linear-gradient(to bottom, ${color} 1px, transparent 1px)`,
    backgroundSize: `${size}px ${size}px`,
});

function Brand({ tone, className }: { tone: Tone; className?: string }) {
    return (
        <Link
            href={home()}
            className={cn('inline-flex items-center gap-2.5', className)}
        >
            <span
                className={cn(
                    'flex size-8 items-center justify-center rounded-lg',
                    tone.brandMark,
                )}
            >
                <AppLogoIcon className="size-4 fill-current" />
            </span>
            <span
                className={cn(
                    'text-base font-semibold tracking-tight',
                    tone.brand,
                )}
            >
                RoomFit
            </span>
        </Link>
    );
}

function Headline({
    tone,
    compact = false,
}: {
    tone: Tone;
    compact?: boolean;
}) {
    return (
        <div className="grid gap-5">
            <p
                className={cn(
                    'font-mono text-[11px] tracking-[0.22em] uppercase',
                    tone.eyebrow,
                    riseIn(0).className,
                )}
                style={riseIn(0).style}
            >
                3D room planner · Malaysia
            </p>
            <h1
                className={cn(
                    'font-semibold tracking-[-0.035em] text-balance',
                    compact
                        ? 'text-4xl leading-[1.02] sm:text-5xl lg:text-[2.75rem]'
                        : 'text-4xl leading-[1.02] sm:text-5xl xl:text-6xl',
                    riseIn(1).className,
                )}
                style={riseIn(1).style}
            >
                <span className={tone.strong}>Furnish your room</span>
                <br />
                <span className={tone.soft}>before it exists.</span>
            </h1>
            <p
                className={cn(
                    'max-w-sm text-base leading-relaxed',
                    tone.body,
                    riseIn(2).className,
                )}
                style={riseIn(2).style}
            >
                Arrange real furniture from local sellers in 3D, and see the
                total before you spend a single ringgit.
            </p>
        </div>
    );
}

function SceneCaption({
    className,
    items,
}: {
    className?: string;
    items: string[];
}) {
    return (
        <div
            className={cn(
                'flex flex-wrap gap-x-5 gap-y-1 font-mono text-[11px] tracking-[0.14em] uppercase',
                className,
            )}
        >
            {items.map((item) => (
                <span key={item}>{item}</span>
            ))}
        </div>
    );
}

const blueprintTone: Tone = {
    brand: 'text-white',
    brandMark: 'bg-teal-300 text-slate-950',
    eyebrow: 'text-teal-300',
    strong: 'text-white',
    soft: 'text-slate-500',
    body: 'text-slate-400',
};

/**
 * A. Dark tech: isometric wireframe room, furniture drawn in piece by piece.
 */
export function BlueprintLogin({ status, canResetPassword }: LoginDesignProps) {
    return (
        <div className="relative min-h-svh overflow-hidden bg-[#06080b]">
            <div
                className="pointer-events-none absolute inset-0 mask-[radial-gradient(ellipse_at_30%_50%,black,transparent_75%)]"
                style={gridStyle('rgb(255 255 255 / 0.045)')}
            />
            <div className="pointer-events-none absolute top-1/4 -left-40 size-[44rem] rounded-full bg-teal-400/10 blur-[140px]" />

            <div className="relative grid min-h-svh lg:grid-cols-[1.15fr_1fr]">
                <section className="relative order-last h-[22rem] sm:h-[28rem] lg:order-none lg:h-auto">
                    <RoomCanvas
                        sceneStyle="blueprint"
                        className="absolute inset-0"
                    />
                    <Brand
                        tone={blueprintTone}
                        className="absolute top-10 left-10 hidden lg:inline-flex"
                    />
                    <SceneCaption
                        className="absolute bottom-6 left-5 text-slate-500 sm:left-10 lg:bottom-10"
                        items={[
                            'Room 01 — 6.0 × 6.0 m',
                            '8 items',
                            'Est. RM 4,280',
                        ]}
                    />
                </section>

                <section className="flex flex-col justify-center px-5 py-10 sm:px-10 lg:px-14 xl:px-20">
                    <div className="mx-auto grid w-full max-w-md gap-8">
                        <Brand tone={blueprintTone} className="lg:hidden" />
                        <Headline tone={blueprintTone} compact />
                        <LoginPanel
                            design="blueprint"
                            status={status}
                            canResetPassword={canResetPassword}
                            firstStep={3}
                        />
                    </div>
                </section>
            </div>
        </div>
    );
}

const floatingTone: Tone = {
    brand: 'text-stone-900',
    brandMark: 'bg-orange-700 text-white',
    eyebrow: 'text-orange-700',
    strong: 'text-stone-900',
    soft: 'text-stone-400',
    body: 'text-stone-600',
};

function PriceTag({
    label,
    price,
    className,
    step,
}: {
    label: string;
    price: string;
    className: string;
    step: number;
}) {
    return (
        <div
            className={cn(
                'absolute hidden rounded-2xl border border-white bg-white/70 px-3.5 py-2.5 shadow-[0_20px_40px_-24px_rgb(120_90_60/0.5)] backdrop-blur-xl sm:block',
                riseIn(step).className,
                className,
            )}
            style={riseIn(step).style}
        >
            <p className="text-xs text-stone-500">{label}</p>
            <p className="text-sm font-semibold text-stone-900 tabular-nums">
                {price}
            </p>
        </div>
    );
}

/**
 * B. Bright future: warm off-white, soft shadows, floating 3D furniture.
 */
export function FloatingLogin({ status, canResetPassword }: LoginDesignProps) {
    return (
        <div className="relative min-h-svh overflow-hidden bg-[#f3efe8]">
            <div
                className="pointer-events-none absolute inset-0 mask-[radial-gradient(ellipse_at_35%_45%,black,transparent_70%)]"
                style={gridStyle('rgb(28 25 23 / 0.05)')}
            />
            <div className="pointer-events-none absolute -top-32 left-1/5 size-[40rem] rounded-full bg-white blur-[120px]" />
            <div className="pointer-events-none absolute -bottom-40 left-1/3 size-[32rem] rounded-full bg-orange-200/40 blur-[140px]" />

            <div className="relative grid min-h-svh lg:grid-cols-[1.15fr_1fr]">
                <section className="relative order-last h-[22rem] sm:h-[28rem] lg:order-none lg:h-auto">
                    <RoomCanvas
                        sceneStyle="floating"
                        className="absolute inset-0"
                    />
                    <Brand
                        tone={floatingTone}
                        className="absolute top-10 left-10 hidden lg:inline-flex"
                    />
                    <PriceTag
                        label="3-seater sofa"
                        price="RM 1,299"
                        className="top-[66%] left-[40%]"
                        step={9}
                    />
                    <PriceTag
                        label="Study chair"
                        price="RM 189"
                        className="top-[42%] left-[72%]"
                        step={10}
                    />
                    <SceneCaption
                        className="absolute bottom-6 left-5 text-stone-500 sm:left-10 lg:bottom-10"
                        items={[
                            'Room 01 — 6.0 × 6.0 m',
                            '8 items',
                            'Est. RM 4,280',
                        ]}
                    />
                </section>

                <section className="flex flex-col justify-center px-5 py-10 sm:px-10 lg:px-14 xl:px-20">
                    <div className="mx-auto grid w-full max-w-md gap-8">
                        <Brand tone={floatingTone} className="lg:hidden" />
                        <Headline tone={floatingTone} compact />
                        <LoginPanel
                            design="floating"
                            status={status}
                            canResetPassword={canResetPassword}
                            firstStep={3}
                        />
                    </div>
                </section>
            </div>
        </div>
    );
}

const immersiveTone: Tone = {
    brand: 'text-white',
    brandMark: 'bg-amber-300 text-stone-950',
    eyebrow: 'text-amber-300',
    strong: 'text-white',
    soft: 'text-stone-400',
    body: 'text-stone-300',
};

/**
 * C. Immersive: the whole page is the 3D room, the form floats on top.
 */
export function ImmersiveLogin({ status, canResetPassword }: LoginDesignProps) {
    return (
        <div className="relative min-h-svh overflow-hidden bg-[#0e0b09]">
            <RoomCanvas sceneStyle="immersive" className="fixed inset-0" />
            <div className="pointer-events-none fixed inset-0 bg-black/45 lg:bg-[linear-gradient(to_right,rgb(0_0_0/0.6),rgb(0_0_0/0)_50%,rgb(0_0_0/0.3))]" />
            <div
                className="pointer-events-none fixed inset-0 mask-[radial-gradient(ellipse_at_center,black,transparent_70%)]"
                style={gridStyle('rgb(255 255 255 / 0.035)', 64)}
            />
            <div className="pointer-events-none fixed top-1/3 right-[8%] size-[30rem] rounded-full bg-amber-400/10 blur-[140px]" />

            <div className="relative mx-auto grid min-h-svh max-w-7xl gap-10 px-5 py-8 sm:px-10 lg:grid-cols-[1fr_26rem] lg:items-center lg:gap-16 lg:py-12">
                <div className="flex flex-col gap-10 lg:h-full lg:justify-between lg:py-4">
                    <Brand tone={immersiveTone} />
                    <div className="hidden lg:block">
                        <Headline tone={immersiveTone} />
                    </div>
                    <SceneCaption
                        className="hidden text-stone-400 lg:flex"
                        items={[
                            'Room 01 — 6.0 × 6.0 m',
                            '8 items',
                            'Move your mouse to look around',
                        ]}
                    />
                </div>

                <div className="grid gap-8">
                    <div className="lg:hidden">
                        <Headline tone={immersiveTone} compact />
                    </div>
                    <LoginPanel
                        design="immersive"
                        status={status}
                        canResetPassword={canResetPassword}
                        firstStep={3}
                    />
                </div>
            </div>
        </div>
    );
}
