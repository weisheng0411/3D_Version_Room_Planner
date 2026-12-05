const words = ['New', 'Second-hand', 'Local sellers', 'Within budget'];

/** A slow ribbon of what RoomFit sells. Stops for reduced motion. */
export default function Marquee() {
    const run = (copy: number) => (
        <ul
            aria-hidden={copy > 0 || undefined}
            className="flex shrink-0 items-center gap-10 pr-10"
        >
            {[...words, ...words].map((word, index) => (
                <li
                    key={`${copy}-${index}`}
                    className="flex items-center gap-10"
                >
                    <span
                        className={
                            index % 2 ? 'font-serif italic' : 'font-serif'
                        }
                    >
                        {word}
                    </span>
                    <span
                        aria-hidden="true"
                        className="size-2 rounded-full bg-brand"
                    />
                </li>
            ))}
        </ul>
    );

    return (
        <section
            aria-label="New, second-hand, local sellers, within budget"
            className="overflow-hidden border-y border-hairline bg-paper py-8 text-[clamp(2.5rem,5.5vw,5rem)] leading-none text-espresso"
        >
            <div className="flex w-max animate-marquee motion-reduce:animate-none">
                {run(0)}
                {run(1)}
            </div>
        </section>
    );
}
