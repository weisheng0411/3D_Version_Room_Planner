import type { Auth } from '@/types/auth';
import type { GuideStep } from '@/types/guide';

declare module 'react' {
    interface InputHTMLAttributes<T> {
        passwordrules?: string;
    }
}

declare module '@inertiajs/core' {
    export interface InertiaConfig {
        sharedPageProps: {
            name: string;
            auth: Auth;
            sidebarOpen: boolean;
            /** Getting-started steps, for providers only. */
            providerGuide: GuideStep[] | null;
            customerGuide: GuideStep[] | null;
            [key: string]: unknown;
        };
    }
}
