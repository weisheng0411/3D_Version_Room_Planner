import { Form, Link } from '@inertiajs/react';
import { Check, Ruler, Store } from 'lucide-react';
import type { CSSProperties } from 'react';
import { SiteButton, SiteLink } from '@/components/site/site-button';
import {
    FieldError,
    PasswordField,
    TextField,
} from '@/components/site/site-field';
import { display } from '@/components/site/site-text';
import { cn } from '@/lib/utils';
import { login } from '@/routes';
import { store } from '@/routes/register';

const roles = [
    {
        value: 'customer',
        title: 'Design a room',
        text: 'Plan and furnish it within budget',
        icon: Ruler,
    },
    {
        value: 'provider',
        title: 'Sell furniture',
        text: 'List pieces with 3D models',
        icon: Store,
    },
];

function cue(step: number): { className: string; style: CSSProperties } {
    return {
        className: 'animate-enter motion-reduce:animate-none',
        style: { animationDelay: `${150 + step * 90}ms` },
    };
}

export default function RegisterForm({
    passwordRules,
    canResetPassword,
}: {
    passwordRules: string;
    canResetPassword: boolean;
}) {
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
                    Create your account
                </h2>
                <p className="text-umber">
                    One account to plan rooms, or to sell your pieces.
                </p>
            </div>

            <Form
                {...store.form()}
                resetOnSuccess={['password', 'password_confirmation']}
                className="grid gap-5"
            >
                {({ processing, errors }) => (
                    <>
                        {Object.keys(errors).length > 0 && (
                            <p
                                role="alert"
                                className="animate-panel-in rounded-[6px] border-l-2 border-warning bg-warning/[0.06] px-4 py-3 text-sm text-warning motion-reduce:animate-none"
                            >
                                Some details need another look before we can
                                create your account.
                            </p>
                        )}

                        <fieldset
                            className={cn('grid gap-2', cue(1).className)}
                            style={cue(1).style}
                            aria-describedby={
                                errors.role ? 'role-error' : undefined
                            }
                        >
                            <legend className="mb-2 text-sm font-medium text-espresso">
                                I want to
                            </legend>
                            <div className="grid grid-cols-2 gap-3">
                                {roles.map((role, index) => (
                                    <label
                                        key={role.value}
                                        className={cn(
                                            'relative grid cursor-pointer gap-1.5 rounded-[6px] border border-hairline bg-paper p-4 text-sm transition-[border-color,box-shadow,background-color] duration-200',
                                            'hover:border-espresso/30',
                                            'has-checked:border-espresso has-checked:shadow-[0_0_0_1px_var(--color-espresso)]',
                                            'has-focus-visible:shadow-[0_0_0_3px_rgb(180_83_42/0.2)]',
                                        )}
                                    >
                                        <input
                                            type="radio"
                                            name="role"
                                            value={role.value}
                                            defaultChecked={index === 0}
                                            className="peer sr-only"
                                            data-test={`role-${role.value}`}
                                        />
                                        <role.icon
                                            className="size-5 text-umber peer-checked:text-brand"
                                            aria-hidden="true"
                                        />
                                        <span className="font-medium text-espresso">
                                            {role.title}
                                        </span>
                                        <span className="text-xs leading-snug text-umber">
                                            {role.text}
                                        </span>
                                        <span className="absolute top-3 right-3 grid size-5 scale-75 place-items-center rounded-full bg-espresso text-paper opacity-0 transition-[opacity,transform] duration-200 peer-checked:scale-100 peer-checked:opacity-100 motion-reduce:transition-none">
                                            <Check
                                                className="size-3"
                                                strokeWidth={3}
                                                aria-hidden="true"
                                            />
                                        </span>
                                    </label>
                                ))}
                            </div>
                            <FieldError id="role-error" message={errors.role} />
                        </fieldset>

                        <div className={cue(2).className} style={cue(2).style}>
                            <TextField
                                id="name"
                                name="name"
                                label="Name"
                                required
                                autoComplete="name"
                                placeholder="Your full name"
                                error={errors.name}
                            />
                        </div>

                        <div className={cue(3).className} style={cue(3).style}>
                            <TextField
                                id="email"
                                name="email"
                                type="email"
                                label="Email"
                                required
                                autoComplete="email"
                                placeholder="you@example.com"
                                error={errors.email}
                            />
                        </div>

                        <div
                            className={cn(
                                'grid gap-5 sm:grid-cols-2 sm:gap-3',
                                cue(4).className,
                            )}
                            style={cue(4).style}
                        >
                            <PasswordField
                                id="password"
                                name="password"
                                label="Password"
                                required
                                autoComplete="new-password"
                                passwordrules={passwordRules}
                                error={errors.password}
                            />
                            <PasswordField
                                id="password_confirmation"
                                name="password_confirmation"
                                label="Confirm"
                                required
                                autoComplete="new-password"
                                passwordrules={passwordRules}
                                error={errors.password_confirmation}
                            />
                        </div>

                        <div
                            className={cn('pt-2', cue(5).className)}
                            style={cue(5).style}
                        >
                            <SiteButton
                                type="submit"
                                scale="lg"
                                isLoading={processing}
                                loadingLabel="Creating account…"
                                data-test="register-user-button"
                                className="w-full"
                            >
                                Create account
                            </SiteButton>
                        </div>
                    </>
                )}
            </Form>

            <div
                className={cn(
                    'grid gap-3 border-t border-hairline pt-6',
                    cue(6).className,
                )}
                style={cue(6).style}
            >
                <p className="text-sm text-umber">Already have an account?</p>
                <SiteLink
                    href={login()}
                    variant="outline"
                    scale="lg"
                    className="w-full"
                >
                    Sign in
                </SiteLink>
            </div>
        </div>
    );
}
