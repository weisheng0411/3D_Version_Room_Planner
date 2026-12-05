import { Form, Head } from '@inertiajs/react';
import { useRef } from 'react';
import SecurityController from '@/actions/App/Http/Controllers/Settings/SecurityController';
import Heading from '@/components/heading';
import { SiteButton } from '@/components/site/site-button';
import { PasswordField } from '@/components/site/site-field';
import type { Props as ManagePasskeysProps } from '@/components/manage-passkeys';
import ManagePasskeys from '@/components/manage-passkeys';
import type { Props as ManageTwoFactorProps } from '@/components/manage-two-factor';
import ManageTwoFactor from '@/components/manage-two-factor';

// oxfmt-ignore
type Props = {
    passwordRules: string;
} & ManagePasskeysProps &
    ManageTwoFactorProps;

export default function Security(props: Props) {
    const passwordInput = useRef<HTMLInputElement>(null);
    const currentPasswordInput = useRef<HTMLInputElement>(null);

    return (
        <>
            <Head title="Security settings" />

            <section className="grid gap-6">
                <Heading
                    variant="small"
                    title="Update password"
                    description="Use a long, random password to keep your account safe."
                />

                <Form
                    {...SecurityController.update.form()}
                    options={{
                        preserveScroll: true,
                    }}
                    resetOnError={[
                        'password',
                        'password_confirmation',
                        'current_password',
                    ]}
                    resetOnSuccess
                    onError={(errors) => {
                        if (errors.password) {
                            passwordInput.current?.focus();
                        }

                        if (errors.current_password) {
                            currentPasswordInput.current?.focus();
                        }
                    }}
                    className="grid gap-5"
                >
                    {({ errors, processing, recentlySuccessful }) => (
                        <>
                            <PasswordField
                                id="current_password"
                                ref={currentPasswordInput}
                                name="current_password"
                                label="Current password"
                                autoComplete="current-password"
                                error={errors.current_password}
                            />

                            <PasswordField
                                id="password"
                                ref={passwordInput}
                                name="password"
                                label="New password"
                                autoComplete="new-password"
                                passwordrules={props.passwordRules}
                                error={errors.password}
                            />

                            <PasswordField
                                id="password_confirmation"
                                name="password_confirmation"
                                label="Confirm new password"
                                autoComplete="new-password"
                                passwordrules={props.passwordRules}
                                error={errors.password_confirmation}
                            />

                            <div className="flex items-center gap-4">
                                <SiteButton
                                    isLoading={processing}
                                    loadingLabel="Saving…"
                                    data-test="update-password-button"
                                >
                                    Save
                                </SiteButton>
                                {recentlySuccessful && (
                                    <p
                                        role="status"
                                        className="text-sm text-umber"
                                    >
                                        Password updated.
                                    </p>
                                )}
                            </div>
                        </>
                    )}
                </Form>
            </section>

            <ManageTwoFactor
                canManageTwoFactor={props.canManageTwoFactor}
                requiresConfirmation={props.requiresConfirmation}
                twoFactorEnabled={props.twoFactorEnabled}
            />

            <ManagePasskeys
                canManagePasskeys={props.canManagePasskeys}
                passkeys={props.passkeys}
            />
        </>
    );
}
