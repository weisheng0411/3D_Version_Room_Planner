import { Head, Link, usePage } from '@inertiajs/react';
import AppLogoIcon from '@/components/app-logo-icon';
import RoomStory, { pressable } from '@/components/home/room-story';
import { cn } from '@/lib/utils';
import { dashboard, home, login, register } from '@/routes';

function SiteNav() {
    const { auth } = usePage().props;

    return (
        <header className="fixed inset-x-0 top-0 z-40 bg-[#f6f2ec]/80 backdrop-blur-md">
            <nav className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between px-5 sm:px-10">
                <Link
                    href={home()}
                    className="inline-flex items-center gap-2.5"
                >
                    <span className="flex size-8 items-center justify-center rounded-lg bg-[#c2410c] text-white">
                        <AppLogoIcon className="size-4 fill-current" />
                    </span>
                    <span className="text-base font-semibold tracking-tight text-stone-900">
                        RoomFit
                    </span>
                </Link>

                <div className="flex items-center gap-2">
                    {auth.user ? (
                        <Link
                            href={dashboard()}
                            className={cn(
                                'inline-flex h-11 items-center rounded-full bg-stone-900 px-5 text-sm font-medium text-white hover:bg-stone-800',
                                pressable,
                            )}
                        >
                            Open dashboard
                        </Link>
                    ) : (
                        <>
                            <Link
                                href={login()}
                                className={cn(
                                    'hidden h-11 items-center rounded-full px-4 text-sm font-medium text-stone-600 hover:text-stone-900 sm:inline-flex',
                                    pressable,
                                )}
                            >
                                Log in
                            </Link>
                            <Link
                                href={register()}
                                className={cn(
                                    'inline-flex h-11 items-center rounded-full bg-stone-900 px-5 text-sm font-medium text-white hover:bg-stone-800',
                                    pressable,
                                )}
                            >
                                Create account
                            </Link>
                        </>
                    )}
                </div>
            </nav>
        </header>
    );
}

export default function Welcome() {
    return (
        <>
            <Head title="Plan your room in 3D" />
            <div className="min-h-svh bg-[#f6f2ec] text-stone-900 antialiased">
                <SiteNav />
                <main>
                    <RoomStory />
                </main>
                <footer className="mx-auto w-full max-w-7xl px-5 py-10 text-xs text-stone-400 sm:px-10">
                    Prices and photos on this page are samples.
                </footer>
            </div>
        </>
    );
}
