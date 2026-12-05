import { CircleCheck, CircleDashed, TriangleAlert } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { DesignProject } from '@/types';

const looks = {
    empty: { icon: CircleDashed, tone: 'bg-paper/90 text-umber ring-hairline' },
    needs_attention: {
        icon: TriangleAlert,
        tone: 'bg-warning text-white ring-warning',
    },
    all_fits: {
        icon: CircleCheck,
        tone: 'bg-paper/90 text-emerald-800 ring-emerald-700/25',
    },
} as const;

export default function ProjectStatusBadge({
    project,
    className,
}: {
    project: Pick<DesignProject, 'status' | 'status_label'>;
    className?: string;
}) {
    const { icon: Icon, tone } = looks[project.status];

    return (
        <span
            className={cn(
                'inline-flex items-center gap-1.5 rounded-[4px] px-2 py-1 text-xs font-medium ring-1 backdrop-blur',
                tone,
                className,
            )}
        >
            <Icon className="size-3.5" aria-hidden="true" />
            {project.status_label}
        </span>
    );
}
