import { Head } from '@inertiajs/react';
import { FloatingLogin } from '@/components/login/login-designs';
import type { LoginDesignProps } from '@/components/login/login-designs';

type Props = LoginDesignProps;

export default function Login({ status, canResetPassword }: Props) {
    return (
        <>
            <Head title="Log in" />
            <FloatingLogin
                status={status}
                canResetPassword={canResetPassword}
            />
        </>
    );
}
