import { Link } from '@inertiajs/react';
import { ArrowRight, Box } from 'lucide-react';
import ProjectActions from '@/components/studio/project-actions';
import ProjectStatusBadge from '@/components/studio/project-status-badge';
import RoomThumbnail from '@/components/studio/room-thumbnail';
import { formatMoney } from '@/lib/money';
import { timeAgo } from '@/lib/time';
import { show } from '@/routes/customer/projects';
import type { DesignProject } from '@/types';

/** "4.5 × 3.6 m · 2.7 m ceiling", or "Uploaded 3D Room". */
export function roomSummary(project: DesignProject): string {
    if (project.room_source === 'upload' || project.room_length_m === null) {
        return project.room_source_label;
    }

    return `${project.room_length_m} × ${project.room_width_m} m · ${project.room_height_m} m ceiling`;
}

export function ProjectPicture({ project }: { project: DesignProject }) {
    if (project.thumbnail_url) {
        return (
            <img
                src={project.thumbnail_url}
                alt={`3D view of ${project.name}`}
                className="size-full object-cover"
            />
        );
    }

    if (project.room_length_m !== null && project.room_width_m !== null) {
        return (
            <div className="size-full p-4">
                <RoomThumbnail
                    length={project.room_length_m}
                    width={project.room_width_m}
                    footprints={project.footprints}
                    plan={project.floor_plan}
                />
            </div>
        );
    }

    return (
        <div className="grid size-full place-items-center text-umber">
            <span className="grid justify-items-center gap-2 text-sm">
                <Box className="size-7" aria-hidden="true" />
                Uploaded 3D Room
            </span>
        </div>
    );
}

export default function ProjectCard({ project }: { project: DesignProject }) {
    const isOver =
        project.budget_limit !== null &&
        project.total_price > project.budget_limit;

    return (
        <article className="group relative grid overflow-hidden rounded-[6px] border border-hairline bg-paper transition-shadow duration-300 hover:shadow-[0_18px_40px_-24px_rgb(43_33_27/0.45)]">
            <div className="relative aspect-[4/3] bg-sand/60">
                <ProjectPicture project={project} />
                <ProjectStatusBadge
                    project={project}
                    className="absolute top-3 left-3"
                />
            </div>
            <div className="grid gap-4 border-t border-hairline p-5">
                <div className="flex items-start justify-between gap-3">
                    <div className="grid min-w-0 gap-1">
                        <h3 className="truncate font-serif text-2xl leading-tight">
                            {project.name}
                        </h3>
                        <p className="text-sm text-umber tabular-nums">
                            {roomSummary(project)}
                        </p>
                    </div>
                    <ProjectActions project={project} className="-mr-2" />
                </div>
                <dl className="grid grid-cols-2 gap-3 text-sm">
                    <div>
                        <dt className="text-umber">Furniture</dt>
                        <dd className="font-medium tabular-nums">
                            {project.items_count}{' '}
                            {project.items_count === 1 ? 'piece' : 'pieces'}
                        </dd>
                    </div>
                    <div>
                        <dt className="text-umber">Total price</dt>
                        <dd
                            className={
                                isOver
                                    ? 'font-medium text-warning tabular-nums'
                                    : 'font-medium tabular-nums'
                            }
                        >
                            {formatMoney(project.total_price)}
                            {project.budget_range_label && (
                                <span className="font-normal text-umber">
                                    {' '}
                                    / {project.budget_range_label}
                                </span>
                            )}
                        </dd>
                    </div>
                </dl>
                <div className="flex items-center justify-between gap-3 border-t border-hairline pt-4">
                    <span className="text-xs text-umber">
                        Edited {timeAgo(project.updated_at)}
                    </span>
                    <Link
                        href={show(project.id)}
                        className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-strong after:absolute after:inset-0 hover:text-brand"
                    >
                        Continue editing
                        <ArrowRight
                            className="size-4 transition-transform duration-300 group-hover:translate-x-0.5 motion-reduce:transition-none"
                            aria-hidden="true"
                        />
                    </Link>
                </div>
            </div>
        </article>
    );
}
