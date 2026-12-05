import { Link } from '@inertiajs/react';
import type { PropsWithChildren } from 'react';
import PageHeader from '@/components/studio/page-header';
import { useCurrentUrl } from '@/hooks/use-current-url';
import { cn } from '@/lib/utils';
import { edit } from '@/routes/profile';
import { edit as editSecurity } from '@/routes/security';

const tabs = [
    { title: 'Profile', href: edit() },
    { title: 'Security', href: editSecurity() },
];

/** Account pages: a serif header, two tabs, then the forms. */
export default function SettingsLayout({ children }: PropsWithChildren) {
    const { isCurrentOrParentUrl } = useCurrentUrl();

    return (
        <div className="grid gap-10">
            <PageHeader
                eyebrow="Account"
                title="Profile"
                description="Your name, email, password and sign-in methods."
            />

            <div className="grid gap-10 lg:grid-cols-12">
                <nav
                    aria-label="Settings"
                    className="flex gap-1 border-b border-hairline lg:col-span-3 lg:flex-col lg:border-b-0"
                >
                    {tabs.map((tab) => {
                        const isActive = isCurrentOrParentUrl(tab.href);

                        return (
                            <Link
                                key={tab.title}
                                href={tab.href}
                                aria-current={isActive ? 'page' : undefined}
                                className={cn(
                                    '-mb-px border-b-2 px-3 py-3 text-sm transition-colors lg:mb-0 lg:rounded-[6px] lg:border-b-0',
                                    isActive
                                        ? 'border-espresso font-medium text-espresso lg:bg-paper lg:ring-1 lg:ring-hairline'
                                        : 'border-transparent text-umber hover:text-espresso',
                                )}
                            >
                                {tab.title}
                            </Link>
                        );
                    })}
                </nav>

                <div className="grid max-w-2xl gap-14 lg:col-span-8 lg:col-start-5 [&>*+*]:border-t [&>*+*]:border-hairline [&>*+*]:pt-12">
                    {children}
                </div>
            </div>
        </div>
    );
}
