import type { ReactNode } from 'react';
import { Eyebrow, display } from '@/components/site/site-text';
import { cn } from '@/lib/utils';

type Props = {
    eyebrow: string;
    title: string;
    description?: ReactNode;
    action?: ReactNode;
    before?: ReactNode;
};

/** The serif heading block that opens every studio page. */
export default function PageHeader({
    eyebrow,
    title,
    description,
    action,
    before,
}: Props) {
    return (
        <header className="flex flex-wrap items-end justify-between gap-6 border-b border-hairline pb-8">
            <div className="grid gap-4">
                {before}
                <Eyebrow className="text-umber">{eyebrow}</Eyebrow>
                <h1
                    className={cn(
                        display,
                        'animate-enter text-5xl leading-[0.95] motion-reduce:animate-none lg:text-6xl',
                    )}
                >
                    {title}
                </h1>
                {description && (
                    <div className="max-w-xl text-umber">{description}</div>
                )}
            </div>
            {action}
        </header>
    );
}
