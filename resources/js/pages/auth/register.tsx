import { Head } from '@inertiajs/react';
import LoginShowcase from '@/components/login/login-showcase';
import RegisterForm from '@/components/login/register-form';
import { photos } from '@/components/site/photo-frame';
import { Wordmark } from '@/components/site/site-nav';

export default function Register({ passwordRules }: { passwordRules: string }) {
    return (
        <>
            <Head title="Create account" />
            <div className="grid min-h-svh bg-canvas font-sans text-espresso antialiased lg:h-svh lg:grid-cols-[3fr_2fr]">
                <LoginShowcase
                    photo={photos.closing}
                    title="Make the room before you buy it."
                    text="Design with real pieces at their real size, or list yours for people who will."
                    className="h-[30svh] min-h-56 lg:h-full"
                />

                <main className="flex flex-col overflow-y-auto px-5 py-8 sm:px-10 lg:px-14 lg:py-10">
                    <Wordmark />
                    <div className="flex flex-1 items-center py-10">
                        <RegisterForm passwordRules={passwordRules} />
                    </div>
                    <p className="text-xs text-umber/70">
                        Photo is a sample image.
                    </p>
                </main>
            </div>
        </>
    );
}
