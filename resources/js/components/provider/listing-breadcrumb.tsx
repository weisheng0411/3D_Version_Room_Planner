import { Link } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';
import { index } from '@/routes/provider/products';

/**
 * The trail above a product page's title: back to My products, then where
 * the provider is now, on one line.
 */
export default function ListingBreadcrumb({ current }: { current: string }) {
    return (
        <nav aria-label="Breadcrumb">
            <ol className="flex flex-wrap items-center gap-2 font-mono text-[11px] tracking-[0.16em] uppercase">
                <li>
                    <Link
                        href={index()}
                        className="group inline-flex items-center gap-1.5 text-umber transition-colors hover:text-espresso"
                    >
                        <ArrowLeft
                            className="size-3.5 transition-transform group-hover:-translate-x-0.5 motion-reduce:transition-none"
                            aria-hidden="true"
                        />
                        My products
                    </Link>
                </li>
                <li aria-hidden="true" className="text-umber/40">
                    /
                </li>
                <li aria-current="page" className="text-brand-strong">
                    {current}
                </li>
            </ol>
        </nav>
    );
}
