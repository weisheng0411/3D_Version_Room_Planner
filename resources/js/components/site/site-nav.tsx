import { Link, usePage } from '@inertiajs/react';
import AppLogoIcon from '@/components/app-logo-icon';
import { SiteLink } from '@/components/site/site-button';
import { cn } from '@/lib/utils';
import { dashboard, home, login, register } from '@/routes';

export function Wordmark({ className }: { className?: string }) {
    return (
        <Link
            href={home()}
            className={cn(
                'inline-flex shrink-0 items-center gap-1.5 text-[24px] leading-none font-semibold tracking-tight text-[#373452]',
                className,
            )}
        >
            <AppLogoIcon className="size-7" />
            Planova
        </Link>
    );
}

export default function SiteNav() {
    const { auth } = usePage().props;

    return (
        <header className="fixed inset-x-0 top-0 z-50 border-b border-hairline bg-canvas/85 backdrop-blur-md">
            <nav
                aria-label="Main"
                className="mx-auto flex h-16 max-w-[90rem] items-center justify-between gap-6 px-5 sm:px-10"
            >
                <Wordmark />

                <div className="flex items-center gap-2">
                    {auth.user ? (
                        <SiteLink href={dashboard()} variant="dark">
                            Dashboard
                        </SiteLink>
                    ) : (
                        <>
                            <SiteLink href={login()} variant="quiet">
                                Login
                            </SiteLink>
                            <SiteLink href={register()} variant="dark">
                                Get Started
                            </SiteLink>
                        </>
                    )}
                </div>
            </nav>
        </header>
    );
}
