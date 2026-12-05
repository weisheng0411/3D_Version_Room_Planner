/** One getting-started step, ticked off from what the person has done. */
export type GuideStep = {
    key: string;
    title: string;
    text: string;
    done: boolean;
    href: string;
    action: string;
};
