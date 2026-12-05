import { router, useForm } from '@inertiajs/react';
import { Copy, FolderOpen, MoreHorizontal, Pencil, Trash2 } from 'lucide-react';
import type { FormEvent, ReactNode } from 'react';
import { useState } from 'react';
import { SiteButton } from '@/components/site/site-button';
import { TextField } from '@/components/site/site-field';
import { display } from '@/components/site/site-text';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { destroy, duplicate, show, update } from '@/routes/customer/projects';
import type { DesignProject } from '@/types';

type Props = {
    project: Pick<DesignProject, 'id' | 'name'>;
    /** Hide "Open" when already in the editor. */
    canOpen?: boolean;
    trigger?: ReactNode;
    className?: string;
};

/**
 * Rename, duplicate or delete a project, from a card or the editor.
 */
export default function ProjectActions({
    project,
    canOpen = true,
    trigger,
    className,
}: Props) {
    const [dialog, setDialog] = useState<'rename' | 'delete' | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const form = useForm({ name: project.name });

    function rename(event: FormEvent) {
        event.preventDefault();
        form.put(update(project.id).url, {
            preserveScroll: true,
            onSuccess: () => setDialog(null),
        });
    }

    function remove() {
        router.delete(destroy(project.id).url, {
            preserveScroll: true,
            onStart: () => setIsDeleting(true),
            onFinish: () => {
                setIsDeleting(false);
                setDialog(null);
            },
        });
    }

    return (
        <>
            <DropdownMenu modal={false}>
                <DropdownMenuTrigger asChild>
                    {trigger ?? (
                        <button
                            type="button"
                            aria-label={`Actions for ${project.name}`}
                            className={cn(
                                'relative z-10 grid size-9 place-items-center rounded-[6px] text-umber hover:bg-espresso/[0.06] hover:text-espresso',
                                className,
                            )}
                        >
                            <MoreHorizontal
                                className="size-4"
                                aria-hidden="true"
                            />
                        </button>
                    )}
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-44">
                    {canOpen && (
                        <DropdownMenuItem
                            onSelect={() => router.visit(show(project.id).url)}
                        >
                            <FolderOpen aria-hidden="true" />
                            Open
                        </DropdownMenuItem>
                    )}
                    <DropdownMenuItem
                        onSelect={() => {
                            form.setData('name', project.name);
                            form.clearErrors();
                            setDialog('rename');
                        }}
                    >
                        <Pencil aria-hidden="true" />
                        Rename
                    </DropdownMenuItem>
                    <DropdownMenuItem
                        onSelect={() =>
                            router.post(
                                duplicate(project.id).url,
                                {},
                                { preserveScroll: true },
                            )
                        }
                    >
                        <Copy aria-hidden="true" />
                        Duplicate
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                        variant="destructive"
                        onSelect={() => setDialog('delete')}
                    >
                        <Trash2 aria-hidden="true" />
                        Delete
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>

            <Dialog
                open={dialog !== null}
                onOpenChange={(open) => !open && setDialog(null)}
            >
                <DialogContent className="gap-6 rounded-[8px] border-hairline bg-canvas p-8 text-espresso">
                    {dialog === 'rename' ? (
                        <form
                            onSubmit={rename}
                            noValidate
                            className="grid gap-6"
                        >
                            <div className="grid gap-2">
                                <DialogTitle
                                    className={cn(display, 'text-3xl')}
                                >
                                    Rename project
                                </DialogTitle>
                                <DialogDescription className="text-umber">
                                    Only the name changes. The room and its
                                    furniture stay as they are.
                                </DialogDescription>
                            </div>
                            <TextField
                                id={`rename-${project.id}`}
                                label="Project name"
                                value={form.data.name}
                                onChange={(event) =>
                                    form.setData('name', event.target.value)
                                }
                                error={form.errors.name}
                                autoFocus
                                required
                            />
                            <div className="flex justify-end gap-2">
                                <SiteButton
                                    type="button"
                                    variant="quiet"
                                    onClick={() => setDialog(null)}
                                >
                                    Cancel
                                </SiteButton>
                                <SiteButton
                                    type="submit"
                                    isLoading={form.processing}
                                >
                                    Save name
                                </SiteButton>
                            </div>
                        </form>
                    ) : (
                        <div className="grid gap-6">
                            <div className="grid gap-2">
                                <DialogTitle
                                    className={cn(display, 'text-3xl')}
                                >
                                    Delete “{project.name}”?
                                </DialogTitle>
                                <DialogDescription className="text-umber">
                                    The room, its layout and any uploaded room
                                    model are removed for good. Products in the
                                    marketplace are not affected.
                                </DialogDescription>
                            </div>
                            <div className="flex justify-end gap-2">
                                <SiteButton
                                    type="button"
                                    variant="quiet"
                                    onClick={() => setDialog(null)}
                                >
                                    Keep it
                                </SiteButton>
                                <SiteButton
                                    type="button"
                                    onClick={remove}
                                    isLoading={isDeleting}
                                    className="bg-warning hover:bg-warning/90"
                                    data-test="confirm-delete-project"
                                >
                                    Delete project
                                </SiteButton>
                            </div>
                        </div>
                    )}
                </DialogContent>
            </Dialog>
        </>
    );
}
