import { Head } from '@inertiajs/react';
import BudgetExample from '@/components/home/budget-example';
import ClosingCta from '@/components/home/closing-cta';
import ForSellers from '@/components/home/for-sellers';
import HeroSequence from '@/components/home/hero-sequence';
import HowItWorks from '@/components/home/how-it-works';
import Manifesto from '@/components/home/manifesto';
import Marquee from '@/components/home/marquee';
import SecondhandCompare from '@/components/home/secondhand-compare';
import SiteFooter from '@/components/site/site-footer';
import SiteNav from '@/components/site/site-nav';

export default function Welcome() {
    return (
        <>
            <Head title="See it in your room before you buy" />
            <div className="min-h-svh bg-canvas font-sans text-espresso antialiased">
                <SiteNav />
                <main>
                    <HeroSequence />
                    <Manifesto />
                    <HowItWorks />
                    <Marquee />
                    <SecondhandCompare />
                    <BudgetExample />
                    <ForSellers />
                    <ClosingCta />
                </main>
                <SiteFooter />
            </div>
        </>
    );
}
