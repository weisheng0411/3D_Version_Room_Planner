import { Form, Link } from '@inertiajs/react';
import type { CSSProperties } from 'react';
import PasskeyVerify from '@/components/passkey-verify';
import { SiteButton, SiteLink } from '@/components/site/site-button';
import {
    CheckField,
    PasswordField,
    TextField,
} from '@/components/site/site-field';
import { display } from '@/components/site/site-text';
import { cn } from '@/lib/utils';
import { register } from '@/routes';
import { store } from '@/routes/login';
import { request } from '@/routes/password';

/** Each block fades up a beat after the one before it. */
function cue(step: number): { className: string; style: CSSProperties } {
    return {
        className: 'animate-enter motion-reduce:animate-none',
        style: { animationDelay: `${150 + step * 90}ms` },
    };
}

type Props = {
    status?: string;
    canResetPassword: boolean;
};

export default function LoginForm({ status, canResetPassword }: Props) {
    return (
        <div className="mx-auto grid w-full max-w-[25rem] gap-8">
            <div
                className={cn('grid gap-3', cue(0).className)}
                style={cue(0).style}
            >
                <h2
                    className={cn(
                        display,
                        'text-5xl leading-none text-espresso',
                    )}
                >
                    Welcome back
                </h2>
                <p className="text-umber">
                    Sign in to pick up where you left off.
                </p>
            </div>

            {status && (
                <p
                    role="status"
                    className="rounded-[6px] border border-hairline bg-paper px-4 py-3 text-sm font-medium text-espresso"
                >
                    {status}
                </p>
            )}

            {/* Renders nothing where the browser has no passkey support. */}
            <div className="-mb-2 [--color-background:var(--color-canvas)] [--color-border:var(--color-hairline)] [--color-foreground:var(--color-espresso)] [--color-input:var(--color-hairline)] [--color-muted-foreground:var(--color-umber)] empty:hidden">
                <PasskeyVerify />
            </div>

            <Form
                {...store.form()}
                resetOnSuccess={['password']}
                className="grid gap-5"
            >
                {({ processing, errors }) => (
                    <>
                        {Object.keys(errors).length > 0 && (
                            <p
                                role="alert"
                                className="animate-panel-in rounded-[6px] border-l-2 border-warning bg-warning/[0.06] px-4 py-3 text-sm text-warning motion-reduce:animate-none"
                            >
                                We couldn’t sign you in. Check the details below
                                and try again.
                            </p>
                        )}

                        <div className={cue(1).className} style={cue(1).style}>
                            <TextField
                                id="email"
                                name="email"
                                type="email"
                                label="Email"
                                required
                                autoFocus
                                autoComplete="email"
                                placeholder="you@example.com"
                                error={errors.email}
                            />
                        </div>

                        <div className={cue(2).className} style={cue(2).style}>
                            <PasswordField
                                id="password"
                                name="password"
                                label="Password"
                                required
                                autoComplete="current-password"
                                placeholder="Your password"
                                error={errors.password}
                                aside={
                                    canResetPassword && (
                                        <Link
                                            href={request()}
                                            className="text-sm text-umber underline decoration-espresso/20 underline-offset-4 transition-colors hover:text-brand hover:decoration-brand/40"
                                        >
                                            Forgot password?
                                        </Link>
                                    )
                                }
                            />
                        </div>

                        <div className={cue(3).className} style={cue(3).style}>
                            <CheckField
                                id="remember"
                                name="remember"
                                label="Remember me"
                            />
                        </div>

                        <div
                            className={cn('grid gap-3 pt-2', cue(4).className)}
                            style={cue(4).style}
                        >
                            <SiteButton
                                type="submit"
                                scale="lg"
                                isLoading={processing}
                                loadingLabel="Signing in…"
                                data-test="login-button"
                                className="w-full"
                            >
                                Sign in
                            </SiteButton>
                        </div>
                    </>
                )}
            </Form>

            <div
                className={cn(
                    'grid gap-3 border-t border-hairline pt-6',
                    cue(5).className,
                )}
                style={cue(5).style}
            >
                <p className="text-sm text-umber">New to RoomFit?</p>
                <SiteLink
                    href={register()}
                    variant="outline"
                    scale="lg"
                    className="w-full"
                >
                    Create account
                </SiteLink>
            </div>
        </div>
    );
}
