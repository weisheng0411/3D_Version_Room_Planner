import { Link, usePage } from '@inertiajs/react';
import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import AppLogoIcon from '@/components/app-logo-icon';
import { SiteLink } from '@/components/site/site-button';
import { cn } from '@/lib/utils';
import { dashboard, home, login, register } from '@/routes';

const sections = [
    { href: '#how-it-works', label: 'How it works' },
    { href: '#marketplace', label: 'Marketplace' },
    { href: '#for-sellers', label: 'For Sellers' },
];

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
    const [isOpen, setIsOpen] = useState(false);

    return (
        <header className="fixed inset-x-0 top-0 z-50 border-b border-hairline bg-canvas/85 backdrop-blur-md">
            <nav
                aria-label="Main"
                className="mx-auto flex h-16 max-w-[90rem] items-center justify-between gap-6 px-5 sm:px-10"
            >
                <Wordmark />

                <ul className="hidden items-center gap-9 text-sm text-umber lg:flex">
                    {sections.map((section) => (
                        <li key={section.href}>
                            <a
                                href={section.href}
                                className="relative py-2 transition-colors duration-200 after:absolute after:inset-x-0 after:bottom-0 after:h-px after:origin-left after:scale-x-0 after:bg-espresso after:transition-transform after:duration-300 after:ease-out hover:text-espresso hover:after:scale-x-100 motion-reduce:after:transition-none"
                            >
                                {section.label}
                            </a>
                        </li>
                    ))}
                </ul>

                <div className="flex items-center gap-2">
                    {auth.user ? (
                        <SiteLink href={dashboard()} variant="dark">
                            Dashboard
                        </SiteLink>
                    ) : (
                        <>
                            <SiteLink
                                href={login()}
                                variant="quiet"
                                className="hidden sm:inline-flex"
                            >
                                Login
                            </SiteLink>
                            <SiteLink href={register()} variant="dark">
                                Get Started
                            </SiteLink>
                        </>
                    )}
                    <button
                        type="button"
                        onClick={() => setIsOpen((open) => !open)}
                        aria-expanded={isOpen}
                        aria-controls="site-menu"
                        aria-label={isOpen ? 'Close menu' : 'Open menu'}
                        className="grid size-11 place-items-center rounded-[6px] text-espresso hover:bg-espresso/[0.06] lg:hidden"
                    >
                        {isOpen ? (
                            <X className="size-5" aria-hidden="true" />
                        ) : (
                            <Menu className="size-5" aria-hidden="true" />
                        )}
                    </button>
                </div>
            </nav>

            <div
                id="site-menu"
                hidden={!isOpen}
                className="border-t border-hairline px-5 pb-6 sm:px-10 lg:hidden"
            >
                <ul className="grid">
                    {[
                        ...sections,
                        ...(auth.user
                            ? []
                            : [{ href: login().url, label: 'Login' }]),
                    ].map((section) => (
                        <li
                            key={section.href}
                            className="border-b border-hairline"
                        >
                            <a
                                href={section.href}
                                onClick={() => setIsOpen(false)}
                                className="block py-4 font-serif text-2xl text-espresso"
                            >
                                {section.label}
                            </a>
                        </li>
                    ))}
                </ul>
            </div>
        </header>
    );
}
