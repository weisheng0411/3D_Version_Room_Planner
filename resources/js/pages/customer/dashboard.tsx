import { Head, Link, usePage } from '@inertiajs/react';
import { ArrowRight, Home, Plus, Ruler, Sparkles } from 'lucide-react';
import PhotoFrame, { photos } from '@/components/site/photo-frame';
import { SiteLink } from '@/components/site/site-button';
import { Eyebrow, display } from '@/components/site/site-text';
import EmptyState from '@/components/studio/empty-state';
import ProjectCard from '@/components/studio/project-card';
import { cn } from '@/lib/utils';
import { create, index } from '@/routes/customer/projects';
import { index as modlyIndex } from '@/routes/customer/modly';
import { index as modlyRoomIndex } from '@/routes/customer/modly/room';
import type { DesignProject } from '@/types';

type Props = {
    projectCount: number;
    recentProjects: DesignProject[];
};

function greeting(): string {
    const hour = new Date().getHours();

    return hour < 12
        ? 'Good morning'
        : hour < 18
          ? 'Good afternoon'
          : 'Good evening';
}

export default function CustomerDashboard({
    projectCount,
    recentProjects,
}: Props) {
    const { auth } = usePage().props;
    const firstName = auth.user.name.split(' ')[0];

    return (
        <>
            <Head title="Dashboard" />
            <div className="grid gap-14">
                <section className="relative isolate grid overflow-hidden rounded-[6px] bg-espresso text-paper lg:grid-cols-12">
                    <div className="grid content-end gap-6 p-8 sm:p-12 lg:col-span-7 lg:min-h-[24rem]">
                        <Eyebrow className="text-paper/60">Your rooms</Eyebrow>
                        <h1
                            className={cn(
                                display,
                                'animate-enter text-[clamp(2.75rem,5vw,4.75rem)] leading-[0.95] motion-reduce:animate-none',
                            )}
                        >
                            {greeting()}, {firstName}.
                        </h1>
                        <p className="max-w-md text-lg leading-relaxed text-paper/70">
                            {projectCount === 0
                                ? 'Start with your room’s size and budget. Then place real pieces and watch the total.'
                                : `You have ${projectCount} design ${projectCount === 1 ? 'project' : 'projects'}. Pick up where you left off, or start a new room.`}
                        </p>
                        <div className="flex flex-wrap gap-3">
                            <SiteLink
                                href={create()}
                                scale="lg"
                                className="w-fit"
                                data-test="new-project-button"
                            >
                                <Plus className="size-5" aria-hidden="true" />
                                New Design Project
                            </SiteLink>
                            <SiteLink
                                href={modlyRoomIndex()}
                                variant="outline"
                                scale="lg"
                                className="w-fit"
                            >
                                <Home className="size-5" aria-hidden="true" />
                                Generate Room from Photo
                            </SiteLink>
                            <SiteLink
                                href={modlyIndex()}
                                variant="outline"
                                scale="lg"
                                className="w-fit"
                            >
                                <Sparkles className="size-5" aria-hidden="true" />
                                Generate Furniture from Photo
                            </SiteLink>
                        </div>
                    </div>
                    <div className="relative hidden lg:col-span-5 lg:block">
                        <PhotoFrame
                            photo={photos.budgetRoom}
                            className="absolute inset-0"
                            mediaClassName="origin-center animate-push-in motion-reduce:animate-none"
                        />
                    </div>
                </section>

                <section
                    aria-labelledby="recent-heading"
                    className="grid gap-8"
                >
                    <div className="flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-5">
                        <h2
                            id="recent-heading"
                            className={cn(display, 'text-4xl')}
                        >
                            Recent projects
                        </h2>
                        {projectCount > recentProjects.length && (
                            <Link
                                href={index()}
                                className="inline-flex items-center gap-1.5 text-sm text-umber hover:text-espresso"
                            >
                                All {projectCount} projects
                                <ArrowRight
                                    className="size-4"
                                    aria-hidden="true"
                                />
                            </Link>
                        )}
                    </div>

                    {recentProjects.length === 0 ? (
                        <EmptyState
                            icon={Ruler}
                            title="No rooms yet"
                            text="A project is one room: typed from its measurements, or uploaded as a 3D model."
                            action={
                                <SiteLink href={create()} variant="dark">
                                    <Plus
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                    Create your first room
                                </SiteLink>
                            }
                        />
                    ) : (
                        <ul className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
                            {recentProjects.map((project) => (
                                <li key={project.id}>
                                    <ProjectCard project={project} />
                                </li>
                            ))}
                        </ul>
                    )}
                </section>
            </div>
        </>
    );
}
