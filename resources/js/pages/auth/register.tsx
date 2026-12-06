import { Head } from '@inertiajs/react';
import LoginShowcase from '@/components/login/login-showcase';
import RegisterForm from '@/components/login/register-form';
import { Wordmark } from '@/components/site/site-nav';

type Props = {
    passwordRules: string;
    canResetPassword: boolean;
};

export default function Register({ passwordRules, canResetPassword }: Props) {
    return (
        <>
            <Head title="Create account" />
            <div className="grid min-h-svh bg-canvas font-sans text-espresso antialiased lg:h-svh lg:grid-cols-[3fr_2fr]">
                <LoginShowcase className="h-[38svh] min-h-64 lg:h-full" />

                <main className="flex flex-col overflow-y-auto px-5 py-8 sm:px-10 lg:px-14 lg:py-10">
                    <div className="flex items-center justify-between">
                        <Wordmark />
                    </div>
                    <div className="flex flex-1 items-center py-12">
                        <RegisterForm
                            passwordRules={passwordRules}
                            canResetPassword={canResetPassword}
                        />
                    </div>
                    <p className="text-xs text-umber/70">
                        Photo is a sample image.
                    </p>
                </main>
            </div>
        </>
    );
}
