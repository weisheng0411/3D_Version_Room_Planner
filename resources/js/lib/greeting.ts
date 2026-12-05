/** "Good morning", "Good afternoon" or "Good evening" for the visitor's clock. */
export function greeting(): string {
    const hour = new Date().getHours();

    return hour < 12
        ? 'Good morning'
        : hour < 18
          ? 'Good afternoon'
          : 'Good evening';
}
