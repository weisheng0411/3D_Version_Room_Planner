import { Head } from '@inertiajs/react';
import { Plus, Ruler, Sparkles } from 'lucide-react';
import { SiteLink } from '@/components/site/site-button';
import EmptyState from '@/components/studio/empty-state';
import PageHeader from '@/components/studio/page-header';
import ProjectCard from '@/components/studio/project-card';
import { create as roomFromPhoto } from '@/routes/customer/projects/from-photo';
import { create } from '@/routes/customer/projects';
import type { DesignProject } from '@/types';

export default function ProjectIndex({
    projects,
}: {
    projects: DesignProject[];
}) {
    return (
        <>
            <Head title="My Design Projects" />
            <div className="grid gap-10">
                <PageHeader
                    eyebrow="Room planner"
                    title="My Design Projects"
                    description={`${projects.length} ${projects.length === 1 ? 'room' : 'rooms'}, most recently edited first.`}
                    action={
                        <div className="flex flex-wrap gap-3">
                            <SiteLink
                                href={roomFromPhoto()}
                                variant="outline"
                                scale="lg"
                            >
                                <Sparkles
                                    className="size-4"
                                    aria-hidden="true"
                                />
                                Room from Photo
                            </SiteLink>
                            <SiteLink href={create()} scale="lg">
                                <Plus className="size-4" aria-hidden="true" />
                                New Design Project
                            </SiteLink>
                        </div>
                    }
                />
                {projects.length === 0 ? (
                    <EmptyState
                        icon={Ruler}
                        title="No rooms yet"
                        text="Start from your room's measurements, or upload a 3D model of the room."
                        action={
                            <SiteLink href={create()} variant="dark">
                                Create your first room
                            </SiteLink>
                        }
                    />
                ) : (
                    <ul className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
                        {projects.map((project) => (
                            <li key={project.id}>
                                <ProjectCard project={project} />
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </>
    );
}
