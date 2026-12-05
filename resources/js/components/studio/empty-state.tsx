import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { display } from '@/components/site/site-text';
import { cn } from '@/lib/utils';

type Props = {
    icon: LucideIcon;
    title: string;
    text: string;
    action?: ReactNode;
    className?: string;
};

/** What a list shows before it has anything in it, with the next step. */
export default function EmptyState({
    icon: Icon,
    title,
    text,
    action,
    className,
}: Props) {
    return (
        <div
            className={cn(
                'grid justify-items-center gap-4 rounded-[6px] border border-dashed border-espresso/25 bg-paper/50 px-6 py-16 text-center sm:py-20',
                className,
            )}
        >
            <span className="grid size-14 place-items-center rounded-full bg-sand text-umber">
                <Icon className="size-6" aria-hidden="true" />
            </span>
            <p className={cn(display, 'text-3xl')}>{title}</p>
            <p className="max-w-sm text-umber">{text}</p>
            {action && <div className="pt-2">{action}</div>}
        </div>
    );
}
