import { Head, usePage } from '@inertiajs/react';
import { useState } from 'react';
import {
    BlueprintLogin,
    FloatingLogin,
    ImmersiveLogin,
} from '@/components/login/login-designs';
import type { LoginDesignProps } from '@/components/login/login-designs';
import type { LoginDesign } from '@/components/login/login-panel';
import { cn } from '@/lib/utils';

type Props = LoginDesignProps;

const designs: Array<{
    key: LoginDesign;
    letter: string;
    label: string;
    component: (props: LoginDesignProps) => React.ReactNode;
}> = [
    {
        key: 'blueprint',
        letter: 'A',
        label: 'Wireframe',
        component: BlueprintLogin,
    },
    {
        key: 'floating',
        letter: 'B',
        label: 'Floating',
        component: FloatingLogin,
    },
    {
        key: 'immersive',
        letter: 'C',
        label: 'Immersive',
        component: ImmersiveLogin,
    },
];

function designFromUrl(url: string): LoginDesign {
    const requested = new URL(url, 'http://localhost').searchParams.get(
        'design',
    );

    return (
        designs.find((design) => design.letter.toLowerCase() === requested)
            ?.key ?? 'blueprint'
    );
}

/**
 * Temporary switcher for comparing the three login design directions.
 */
function DesignSwitcher({
    current,
    onChange,
}: {
    current: LoginDesign;
    onChange: (design: LoginDesign) => void;
}) {
    return (
        <div
            role="group"
            aria-label="Compare design directions"
            className="fixed top-4 right-4 z-50 flex items-center gap-1 rounded-full border border-white/15 bg-neutral-950/80 p-1 shadow-2xl backdrop-blur-xl sm:top-auto sm:right-auto sm:bottom-4 sm:left-1/2 sm:-translate-x-1/2"
        >
            {designs.map((design) => {
                const isCurrent = design.key === current;

                return (
                    <button
                        key={design.key}
                        type="button"
                        aria-pressed={isCurrent}
                        onClick={() => onChange(design.key)}
                        className={cn(
                            'flex h-9 items-center gap-2 rounded-full px-3.5 text-xs font-medium transition-[background-color,color,transform] duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:outline-none active:scale-95 motion-reduce:transition-none',
                            isCurrent
                                ? 'bg-white text-neutral-950'
                                : 'text-neutral-300 hover:text-white',
                        )}
                    >
                        <span className="font-mono">{design.letter}</span>
                        <span className="hidden sm:inline">{design.label}</span>
                    </button>
                );
            })}
        </div>
    );
}

export default function Login({ status, canResetPassword }: Props) {
    const { url } = usePage();
    const [design, setDesign] = useState<LoginDesign>(() => designFromUrl(url));
    const current = designs.find((item) => item.key === design) ?? designs[0];
    const Design = current.component;

    const changeDesign = (next: LoginDesign): void => {
        setDesign(next);

        const url = new URL(window.location.href);
        url.searchParams.set(
            'design',
            designs.find((item) => item.key === next)?.letter.toLowerCase() ??
                'a',
        );
        window.history.replaceState(window.history.state, '', url);
    };

    return (
        <>
            <Head title="Log in" />
            <Design
                key={design}
                status={status}
                canResetPassword={canResetPassword}
            />
            <DesignSwitcher current={design} onChange={changeDesign} />
        </>
    );
}
