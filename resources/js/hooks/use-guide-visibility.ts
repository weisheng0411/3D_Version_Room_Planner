import { useCallback, useEffect, useState } from 'react';

/** Which guide: each role remembers its own choice. */
export type GuideName = 'provider' | 'customer';

const CHANGE_EVENT = 'roomfit:guide-visibility';

/**
 * Whether the person has hidden a getting-started guide. Remembered in this
 * browser, and kept in step between every place that guide shows.
 */
export function useGuideVisibility(guide: GuideName = 'provider'): {
    isHidden: boolean;
    setHidden: (hidden: boolean) => void;
} {
    const storageKey = `roomfit.${guide}-guide.hidden`;
    const [isHidden, setIsHidden] = useState(false);

    useEffect(() => {
        const read = () =>
            setIsHidden(window.localStorage.getItem(storageKey) === '1');

        read();
        window.addEventListener(CHANGE_EVENT, read);

        return () => window.removeEventListener(CHANGE_EVENT, read);
    }, [storageKey]);

    const setHidden = useCallback(
        (hidden: boolean) => {
            window.localStorage.setItem(storageKey, hidden ? '1' : '0');
            window.dispatchEvent(new Event(CHANGE_EVENT));
        },
        [storageKey],
    );

    return { isHidden, setHidden };
}
