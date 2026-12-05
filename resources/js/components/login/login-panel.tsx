import { Form } from '@inertiajs/react';
import { Sofa, Store } from 'lucide-react';
import type { CSSProperties } from 'react';
import { useState } from 'react';
import InputError from '@/components/input-error';
import PasskeyVerify from '@/components/passkey-verify';
import PasswordInput from '@/components/password-input';
import TextLink from '@/components/text-link';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/utils';
import { register } from '@/routes';
import { store } from '@/routes/login';
import { request } from '@/routes/password';

type AccountType = 'customer' | 'seller';

type PanelTheme = {
    /** Overrides shadcn colour variables so shared components match. */
    variables: string;
    panel: string;
    heading: string;
    muted: string;
    label: string;
    field: string;
    toggleTrack: string;
    toggleActive: string;
    toggleIdle: string;
    checkbox: string;
    link: string;
    button: string;
};

const pressable =
    'transition-[transform,background-color,box-shadow] duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] active:scale-[0.96] active:duration-75 motion-reduce:transition-none motion-reduce:active:scale-100';

const fieldBase =
    'h-11 rounded-xl px-3.5 text-base shadow-none transition-[border-color,box-shadow,background-color] duration-300 md:text-sm motion-reduce:transition-none';

const theme: PanelTheme = {
    variables:
        '[--color-background:#f7f4ee] [--color-foreground:#1c1917] [--color-border:rgb(28_25_23/0.1)] [--color-input:rgb(28_25_23/0.12)] [--color-muted-foreground:#78716c] [--color-ring:#c2410c]',
    panel: 'border border-white bg-white/60 shadow-[0_40px_80px_-40px_rgb(120_90_60/0.35)] backdrop-blur-2xl',
    heading: 'text-stone-900',
    muted: 'text-stone-500',
    label: 'text-stone-700',
    field: cn(
        fieldBase,
        'border-stone-900/10 bg-white/80 text-stone-900 placeholder:text-stone-400 focus-visible:border-orange-700/50 focus-visible:bg-white focus-visible:shadow-[0_0_0_4px_rgb(194_65_12/0.1),0_8px_28px_-8px_rgb(194_65_12/0.35)] focus-visible:ring-0',
    ),
    toggleTrack: 'bg-stone-900/[0.04] ring-1 ring-stone-900/5',
    toggleActive: 'bg-white text-stone-900 shadow-sm',
    toggleIdle: 'text-stone-500 hover:text-stone-900',
    checkbox:
        'border-stone-900/25 data-[state=checked]:border-orange-700 data-[state=checked]:bg-orange-700',
    link: 'text-orange-700 decoration-orange-700/30 hover:text-orange-800',
    button: cn(
        pressable,
        'bg-orange-700 text-white shadow-[0_12px_24px_-12px_rgb(194_65_12/0.8)] hover:bg-orange-800',
    ),
};

const accountTypes: Record<
    AccountType,
    {
        label: string;
        icon: typeof Sofa;
        heading: string;
        description: string;
        registerPrompt: string;
        registerLabel: string;
    }
> = {
    customer: {
        label: 'Customer',
        icon: Sofa,
        heading: 'Welcome back',
        description: 'Pick up where you left off in your room.',
        registerPrompt: 'New to RoomFit?',
        registerLabel: 'Create an account',
    },
    seller: {
        label: 'Seller',
        icon: Store,
        heading: 'Seller login',
        description: 'Manage your shop, listings and orders.',
        registerPrompt: 'Want to sell on RoomFit?',
        registerLabel: 'Open a seller account',
    },
};

/**
 * Props for one staggered entrance step. Respects reduced motion.
 */
export function riseIn(step: number): {
    className: string;
    style: CSSProperties;
} {
    return {
        className: 'animate-rise motion-reduce:animate-none',
        style: { animationDelay: `${120 + step * 80}ms` },
    };
}

type Props = {
    status?: string;
    canResetPassword: boolean;
    firstStep?: number;
    className?: string;
};

export default function LoginPanel({
    status,
    canResetPassword,
    firstStep = 0,
    className,
}: Props) {
    const [accountType, setAccountType] = useState<AccountType>('customer');
    const copy = accountTypes[accountType];
    const step = (offset: number) => riseIn(firstStep + offset);

    return (
        <div
            className={cn(
                'rounded-3xl p-6 text-(--color-foreground) sm:p-8',
                theme.variables,
                theme.panel,
                step(0).className,
                className,
            )}
            style={step(0).style}
        >
            <div className="flex flex-col gap-6">
                <div
                    role="group"
                    aria-label="Account type"
                    className={cn(
                        'grid grid-cols-2 gap-1 rounded-2xl p-1',
                        theme.toggleTrack,
                        step(1).className,
                    )}
                    style={step(1).style}
                >
                    {(Object.keys(accountTypes) as AccountType[]).map(
                        (type) => {
                            const { label, icon: Icon } = accountTypes[type];
                            const isSelected = accountType === type;

                            return (
                                <button
                                    key={type}
                                    type="button"
                                    aria-pressed={isSelected}
                                    onClick={() => setAccountType(type)}
                                    className={cn(
                                        'flex h-10 items-center justify-center gap-2 rounded-xl text-sm font-medium focus-visible:ring-2 focus-visible:ring-(--color-ring) focus-visible:outline-none',
                                        pressable,
                                        isSelected
                                            ? theme.toggleActive
                                            : theme.toggleIdle,
                                    )}
                                >
                                    <Icon className="size-4" />
                                    {label}
                                </button>
                            );
                        },
                    )}
                </div>

                <div
                    className={cn('grid gap-1.5', step(2).className)}
                    style={step(2).style}
                >
                    <h2
                        className={cn(
                            'text-2xl font-semibold tracking-tight',
                            theme.heading,
                        )}
                    >
                        {copy.heading}
                    </h2>
                    <p className={cn('text-sm', theme.muted)}>
                        {copy.description}
                    </p>
                </div>

                {status && (
                    <div
                        className={cn(
                            'rounded-xl border border-(--color-border) px-4 py-3 text-sm font-medium',
                            theme.heading,
                        )}
                    >
                        {status}
                    </div>
                )}

                <div className={step(3).className} style={step(3).style}>
                    <PasskeyVerify />

                    <Form
                        {...store.form()}
                        resetOnSuccess={['password']}
                        className="flex flex-col gap-5"
                    >
                        {({ processing, errors }) => (
                            <>
                                <div className="grid gap-2">
                                    <Label
                                        htmlFor="email"
                                        className={theme.label}
                                    >
                                        Email address
                                    </Label>
                                    <Input
                                        id="email"
                                        type="email"
                                        name="email"
                                        required
                                        autoFocus
                                        autoComplete="email"
                                        placeholder="you@example.com"
                                        className={theme.field}
                                    />
                                    <InputError message={errors.email} />
                                </div>

                                <div className="grid gap-2">
                                    <Label
                                        htmlFor="password"
                                        className={theme.label}
                                    >
                                        Password
                                    </Label>
                                    <PasswordInput
                                        id="password"
                                        name="password"
                                        required
                                        autoComplete="current-password"
                                        placeholder="Your password"
                                        className={theme.field}
                                    />
                                    <InputError message={errors.password} />
                                </div>

                                <div className="flex items-center justify-between gap-4">
                                    <div className="flex items-center gap-2.5">
                                        <Checkbox
                                            id="remember"
                                            name="remember"
                                            className={theme.checkbox}
                                        />
                                        <Label
                                            htmlFor="remember"
                                            className={cn(
                                                'font-normal',
                                                theme.label,
                                            )}
                                        >
                                            Remember me
                                        </Label>
                                    </div>

                                    {canResetPassword && (
                                        <TextLink
                                            href={request()}
                                            className={cn(
                                                'text-sm',
                                                theme.link,
                                            )}
                                        >
                                            Forgot password?
                                        </TextLink>
                                    )}
                                </div>

                                <Button
                                    type="submit"
                                    disabled={processing}
                                    data-test="login-button"
                                    className={cn(
                                        'mt-1 h-11 w-full rounded-xl text-base font-semibold md:text-sm',
                                        theme.button,
                                    )}
                                >
                                    {processing && <Spinner />}
                                    Log in
                                </Button>
                            </>
                        )}
                    </Form>
                </div>

                <p
                    className={cn(
                        'text-center text-sm',
                        theme.muted,
                        step(4).className,
                    )}
                    style={step(4).style}
                >
                    {copy.registerPrompt}{' '}
                    <TextLink
                        href={register()}
                        className={cn('font-medium', theme.link)}
                    >
                        {copy.registerLabel}
                    </TextLink>
                </p>
            </div>
        </div>
    );
}
