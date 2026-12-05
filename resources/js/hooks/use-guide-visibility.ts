import { useCallback, useEffect, useState } from 'react';

const STORAGE_KEY = 'roomfit.provider-guide.hidden';
const CHANGE_EVENT = 'roomfit:guide-visibility';

/**
 * Whether the provider has hidden the getting-started guide. Remembered in
 * this browser, and kept in step between the dashboard card and the strip.
 */
export function useGuideVisibility(): {
    isHidden: boolean;
    setHidden: (hidden: boolean) => void;
} {
    const [isHidden, setIsHidden] = useState(false);

    useEffect(() => {
        const read = () =>
            setIsHidden(window.localStorage.getItem(STORAGE_KEY) === '1');

        read();
        window.addEventListener(CHANGE_EVENT, read);

        return () => window.removeEventListener(CHANGE_EVENT, read);
    }, []);

    const setHidden = useCallback((hidden: boolean) => {
        window.localStorage.setItem(STORAGE_KEY, hidden ? '1' : '0');
        window.dispatchEvent(new Event(CHANGE_EVENT));
    }, []);

    return { isHidden, setHidden };
}
