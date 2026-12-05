import { Head } from '@inertiajs/react';
import HeroSequence from '@/components/home/hero-sequence';
import SiteNav from '@/components/site/site-nav';

export default function Welcome() {
    return (
        <>
            <Head title="See it in your room before you buy" />
            <div className="min-h-svh bg-canvas font-sans text-espresso antialiased">
                <SiteNav />
                <main>
                    <HeroSequence />
                </main>
            </div>
        </>
    );
}
