import { Link } from '@inertiajs/react';
import { login, register } from '@/routes';

const columns = [
    {
        title: 'Plan',
        links: [
            { label: 'How it works', href: '#how-it-works' },
            { label: 'Budget', href: '#budget' },
        ],
    },
    {
        title: 'Shop',
        links: [
            { label: 'Marketplace', href: '#marketplace' },
            { label: 'For Sellers', href: '#for-sellers' },
        ],
    },
];

export default function SiteFooter() {
    return (
        <footer className="bg-espresso text-paper/70">
            <div className="mx-auto grid max-w-[90rem] gap-12 px-5 pt-16 pb-10 sm:px-10 lg:grid-cols-[2fr_1fr_1fr_1fr]">
                <div className="grid content-start gap-4">
                    <p className="font-serif text-4xl leading-none text-paper">
                        RoomFit
                    </p>
                    <p className="max-w-xs text-sm leading-relaxed">
                        Plan the room, place real pieces, keep to the budget.
                        Then buy.
                    </p>
                </div>
                {columns.map((column) => (
                    <nav
                        key={column.title}
                        aria-label={column.title}
                        className="grid content-start gap-3 text-sm"
                    >
                        <p className="font-mono text-[11px] tracking-[0.16em] text-paper/40 uppercase">
                            {column.title}
                        </p>
                        {column.links.map((link) => (
                            <a
                                key={link.href}
                                href={link.href}
                                className="w-fit hover:text-paper"
                            >
                                {link.label}
                            </a>
                        ))}
                    </nav>
                ))}
                <nav
                    aria-label="Account"
                    className="grid content-start gap-3 text-sm"
                >
                    <p className="font-mono text-[11px] tracking-[0.16em] text-paper/40 uppercase">
                        Account
                    </p>
                    <Link href={login()} className="w-fit hover:text-paper">
                        Login
                    </Link>
                    <Link href={register()} className="w-fit hover:text-paper">
                        Get Started
                    </Link>
                </nav>
            </div>
            <div className="mx-auto flex max-w-[90rem] flex-col gap-2 border-t border-paper/10 px-5 py-6 text-xs text-paper/40 sm:flex-row sm:justify-between sm:px-10">
                <span>© {new Date().getFullYear()} RoomFit</span>
                <span>Photos, prices and listings are samples.</span>
            </div>
        </footer>
    );
}
