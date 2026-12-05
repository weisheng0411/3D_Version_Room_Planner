import { Form, Head, usePage } from '@inertiajs/react';
import ProfileController from '@/actions/App/Http/Controllers/Settings/ProfileController';
import DeleteUser from '@/components/delete-user';
import Heading from '@/components/heading';
import { SiteButton } from '@/components/site/site-button';
import { TextField } from '@/components/site/site-field';

export default function Profile() {
    const { auth } = usePage().props;

    return (
        <>
            <Head title="Profile settings" />

            <section className="grid gap-6">
                <Heading
                    variant="small"
                    title="Your details"
                    description="Update your name and email address."
                />

                <Form
                    {...ProfileController.update.form()}
                    options={{ preserveScroll: true }}
                    className="grid gap-5"
                >
                    {({ processing, errors, recentlySuccessful }) => (
                        <>
                            <TextField
                                id="name"
                                name="name"
                                label="Name"
                                defaultValue={auth.user.name}
                                required
                                autoComplete="name"
                                error={errors.name}
                            />

                            <TextField
                                id="email"
                                name="email"
                                type="email"
                                label="Email"
                                defaultValue={auth.user.email}
                                required
                                autoComplete="username"
                                error={errors.email}
                            />

                            <p className="text-sm text-umber">
                                Account type:{' '}
                                <span className="font-medium text-espresso capitalize">
                                    {auth.user.role}
                                </span>
                            </p>

                            <div className="flex items-center gap-4">
                                <SiteButton
                                    isLoading={processing}
                                    loadingLabel="Saving…"
                                    data-test="update-profile-button"
                                >
                                    Save
                                </SiteButton>
                                {recentlySuccessful && (
                                    <p
                                        role="status"
                                        className="text-sm text-umber"
                                    >
                                        Saved.
                                    </p>
                                )}
                            </div>
                        </>
                    )}
                </Form>
            </section>

            <DeleteUser />
        </>
    );
}
