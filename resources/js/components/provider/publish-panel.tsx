import { router, usePage } from '@inertiajs/react';
import { AlertCircle, CheckCircle2, Circle } from 'lucide-react';
import { useState } from 'react';
import StatusBadge from '@/components/provider/status-badge';
import StepBadge from '@/components/provider/step-badge';
import { SiteButton } from '@/components/site/site-button';
import { cn } from '@/lib/utils';
import {
    destroy as unpublish,
    store as publish,
} from '@/routes/provider/products/publication';
import type { Product } from '@/types';

type Props = {
    product: Product;
    blockers: string[];
};

/**
 * Shows what a product still needs before customers can see it, and the
 * button that publishes it. Works on the saved version of the product.
 */
export default function PublishPanel({ product, blockers }: Props) {
    const { errors } = usePage().props;
    const [isBusy, setIsBusy] = useState(false);
    const isPublished = product.status === 'published';

    const checks = [
        { label: 'Details and real size saved', done: true, required: true },
        {
            label: '3D model uploaded (.glb or .gltf)',
            done: product.model_url !== null,
            required: true,
        },
    ];

    function toggle() {
        const options = {
            preserveScroll: true,
            onStart: () => setIsBusy(true),
            onFinish: () => setIsBusy(false),
        };

        if (isPublished) {
            router.delete(unpublish(product.id).url, options);
        } else {
            router.post(publish(product.id).url, {}, options);
        }
    }

    return (
        <aside
            aria-labelledby="publish-heading"
            data-step-section
            className="grid gap-5 rounded-[6px] border border-hairline bg-paper p-6"
        >
            <div className="flex items-center justify-between gap-3">
                <h2
                    id="publish-heading"
                    className="flex scroll-mt-28 items-center gap-3 font-mono text-[11px] tracking-[0.16em] text-umber uppercase"
                >
                    <StepBadge
                        number={5}
                        state={
                            isPublished
                                ? 'done'
                                : blockers.length === 0
                                  ? 'next'
                                  : 'todo'
                        }
                    />
                    Step 5 · Publishing
                </h2>
                <StatusBadge status={product.status} />
            </div>

            <ul className="grid gap-2.5 text-sm">
                {checks.map((check) => (
                    <li key={check.label} className="flex items-center gap-2.5">
                        {check.done ? (
                            <CheckCircle2
                                className="size-4 shrink-0 text-brand"
                                aria-hidden="true"
                            />
                        ) : (
                            <Circle
                                className={cn(
                                    'size-4 shrink-0',
                                    check.required
                                        ? 'text-warning'
                                        : 'text-umber/40',
                                )}
                                aria-hidden="true"
                            />
                        )}
                        <span
                            className={
                                check.done ? 'text-espresso' : 'text-umber'
                            }
                        >
                            {check.label}
                            <span className="sr-only">
                                {check.done ? ' (done)' : ' (not yet)'}
                            </span>
                        </span>
                    </li>
                ))}
            </ul>

            {errors.publish && (
                <p
                    role="alert"
                    className="flex items-start gap-2 rounded-[6px] bg-warning/10 px-3 py-2.5 text-sm text-warning"
                >
                    <AlertCircle
                        className="mt-0.5 size-4 shrink-0"
                        aria-hidden="true"
                    />
                    {errors.publish}
                </p>
            )}

            <SiteButton
                type="button"
                variant={isPublished ? 'outline' : 'primary'}
                onClick={toggle}
                isLoading={isBusy}
                disabled={!isPublished && blockers.length > 0}
                data-test="publish-button"
            >
                {isPublished ? 'Move back to draft' : 'Publish'}
            </SiteButton>
            <p className="text-xs leading-relaxed text-umber">
                {isPublished
                    ? 'Customers can find and place this piece. Moving it back to draft hides it from new rooms.'
                    : blockers.length > 0
                      ? 'Finish the checklist and save, then publish.'
                      : 'Ready. Publishing uses the saved version.'}
            </p>
        </aside>
    );
}
