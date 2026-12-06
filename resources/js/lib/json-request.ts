/** Laravel's CSRF cookie, sent back as a header on JSON requests. */
export function xsrfToken(): string {
    const match = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/);

    return match ? decodeURIComponent(match[1]) : '';
}

/** The message to show for a failed JSON request: the photo's error, the server's message, or the fallback. */
export async function readMessage(
    response: Response,
    fallback: string,
): Promise<string> {
    try {
        const body = await response.json();

        return (
            body?.errors?.image?.[0] ??
            (typeof body?.message === 'string' ? body.message : fallback)
        );
    } catch {
        return fallback;
    }
}
