import { Link, router, usePage } from '@inertiajs/react';
import { LogOut, Menu, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import GuideStrip from '@/components/provider/guide-strip';
import { Wordmark } from '@/components/site/site-nav';
import { CUSTOMER_GUIDE_KEY } from '@/hooks/use-guide-visibility';
import { cn } from '@/lib/utils';
import { logout, marketplace } from '@/routes';
import { dashboard as customerDashboard, planner } from '@/routes/customer';
import { index as projects } from '@/routes/customer/projects';
import { edit as profile } from '@/routes/profile';
import { dashboard as providerDashboard } from '@/routes/provider';
import {
    create as newProduct,
    index as products,
} from '@/routes/provider/products';

type NavLink = {
    href: string;
    label: string;
    matches?: string[];
    /** Exact pages that belong to this link even though another link's path is a prefix. */
    pages?: RegExp[];
};

function linksFor(role: 'customer' | 'provider' | undefined): NavLink[] {
    const profileLink = {
        href: profile().url,
        label: 'Profile',
        matches: ['/settings'],
    };

    if (role === 'provider') {
        return [
            { href: providerDashboard().url, label: 'Dashboard' },
            { href: products().url, label: 'My Products' },
            { href: newProduct().url, label: 'Add New Product' },
            { href: marketplace().url, label: 'Marketplace' },
            profileLink,
        ];
    }

    return [
        { href: customerDashboard().url, label: 'Dashboard' },
        { href: marketplace().url, label: 'Marketplace' },
        {
            href: planner().url,
            label: 'Room Planner',
            // The 3D editor for one project is the room planner itself.
            pages: [/^\/customer\/projects\/\d+$/],
        },
        { href: projects().url, label: 'My Design Projects' },
        profileLink,
    ];
}

/**
 * The link whose path is the longest prefix of the current page is the
 * active one, so "Add New Product" wins over "My Products" on its own page.
 */
function activeHref(links: NavLink[], path: string): string | undefined {
    const exact = links.find((link) =>
        link.pages?.some((page) => page.test(path)),
    );

    if (exact) {
        return exact.href;
    }

    return links
        .flatMap((link) =>
            [link.href, ...(link.matches ?? [])].map((prefix) => ({
                href: link.href,
                prefix,
            })),
        )
        .filter(
            ({ prefix }) => path === prefix || path.startsWith(`${prefix}/`),
        )
        .sort((a, b) => b.prefix.length - a.prefix.length)[0]?.href;
}

/**
 * The working area for signed-in people: same paper, ink and serif as the
 * public site, with a slim bar instead of the marketing nav.
 */
export default function StudioLayout({ children }: { children: ReactNode }) {
    const page = usePage();
    const { auth } = page.props;
    const [isOpen, setIsOpen] = useState(false);
    const links = linksFor(auth.user?.role);
    const path = new URL(page.url, 'http://x').pathname;
    const current = activeHref(links, path);

    // Dialogs render outside this tree, so the brand tokens go on <body> too.
    useEffect(() => {
        document.body.classList.add('theme-site');

        return () => document.body.classList.remove('theme-site');
    }, []);

    useEffect(() => setIsOpen(false), [path]);

    return (
        <div className="theme-site min-h-svh bg-canvas font-sans text-espresso antialiased">
            <header className="sticky top-0 z-40 border-b border-hairline bg-canvas/90 backdrop-blur-md">
                <div className="mx-auto flex h-16 max-w-[90rem] items-center justify-between gap-6 px-5 sm:px-10">
                    <div className="flex min-w-0 items-center gap-10">
                        <Wordmark />
                        <nav
                            aria-label="Main"
                            className="hidden items-center gap-7 text-sm lg:flex"
                        >
                            {links.map((link) => (
                                <Link
                                    key={link.href}
                                    href={link.href}
                                    aria-current={
                                        link.href === current
                                            ? 'page'
                                            : undefined
                                    }
                                    className={cn(
                                        'relative py-2 whitespace-nowrap transition-colors duration-200',
                                        'after:absolute after:inset-x-0 after:bottom-0 after:h-px after:origin-left after:bg-espresso after:transition-transform after:duration-300 motion-reduce:after:transition-none',
                                        link.href === current
                                            ? 'text-espresso after:scale-x-100'
                                            : 'text-umber after:scale-x-0 hover:text-espresso hover:after:scale-x-100',
                                    )}
                                >
                                    {link.label}
                                </Link>
                            ))}
                        </nav>
                    </div>

                    <div className="flex items-center gap-2 text-sm">
                        <span className="hidden items-center gap-2 text-umber xl:flex">
                            {auth.user?.name}
                            <span className="rounded-[4px] border border-hairline px-1.5 py-0.5 font-mono text-[10px] tracking-[0.14em] uppercase">
                                {auth.user?.role}
                            </span>
                        </span>
                        <Link
                            href={logout()}
                            as="button"
                            onClick={() => router.flushAll()}
                            className="hidden h-10 items-center gap-2 rounded-[6px] px-3 text-umber hover:bg-espresso/[0.06] hover:text-espresso sm:inline-flex"
                            data-test="logout-button"
                        >
                            <LogOut className="size-4" aria-hidden="true" />
                            Log out
                        </Link>
                        <button
                            type="button"
                            onClick={() => setIsOpen((open) => !open)}
                            aria-expanded={isOpen}
                            aria-controls="studio-menu"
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
                </div>

                <div
                    id="studio-menu"
                    hidden={!isOpen}
                    className="border-t border-hairline px-5 pb-6 sm:px-10 lg:hidden"
                >
                    <ul className="grid">
                        {links.map((link) => (
                            <li
                                key={link.href}
                                className="border-b border-hairline"
                            >
                                <Link
                                    href={link.href}
                                    aria-current={
                                        link.href === current
                                            ? 'page'
                                            : undefined
                                    }
                                    className={cn(
                                        'block py-4 font-serif text-2xl',
                                        link.href === current
                                            ? 'text-brand'
                                            : 'text-espresso',
                                    )}
                                >
                                    {link.label}
                                </Link>
                            </li>
                        ))}
                        <li>
                            <Link
                                href={logout()}
                                as="button"
                                onClick={() => router.flushAll()}
                                className="flex items-center gap-2 py-4 text-umber"
                            >
                                <LogOut className="size-4" aria-hidden="true" />
                                Log out · {auth.user?.name}
                            </Link>
                        </li>
                    </ul>
                </div>
            </header>
            {page.props.providerGuide && path !== providerDashboard().url && (
                <GuideStrip steps={page.props.providerGuide} path={path} />
            )}
            {page.props.customerGuide && path !== customerDashboard().url && (
                <GuideStrip
                    steps={page.props.customerGuide}
                    path={path}
                    hereText="You’re on this step. It happens on this page."
                    storageKey={CUSTOMER_GUIDE_KEY}
                    testId="customer-guide-strip"
                />
            )}
            <main className="mx-auto max-w-[90rem] px-5 py-10 sm:px-10 lg:py-14">
                {children}
            </main>
        </div>
    );
}
