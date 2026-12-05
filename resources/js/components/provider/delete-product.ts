import { router } from '@inertiajs/react';
import { destroy } from '@/routes/provider/products';
import type { Product } from '@/types';

/** Ask first, saying which customer rooms lose the piece, then delete. */
export function deleteProduct(product: Product): void {
    const placements = product.placements_count ?? 0;
    const warning =
        placements > 0
            ? ` It is placed in ${placements} customer room${placements === 1 ? '' : 's'} and will be taken out of them.`
            : '';

    if (
        window.confirm(`Delete “${product.name}” and its 3D model?${warning}`)
    ) {
        router.delete(destroy(product.id).url, { preserveScroll: true });
    }
}
