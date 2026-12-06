import { useCallback, useEffect, useState } from 'react';

/** Where the provider's choice is kept; other guides pass their own key. */
export const PROVIDER_GUIDE_KEY = 'roomfit.provider-guide.hidden';

export const CUSTOMER_GUIDE_KEY = 'roomfit.customer-guide.hidden';
const CHANGE_EVENT = 'roomfit:guide-visibility';

/**
 * Whether the person has hidden a getting-started guide. Remembered in this
 * browser, and kept in step between the dashboard card and the strip.
 */
export function useGuideVisibility(storageKey = PROVIDER_GUIDE_KEY): {
    isHidden: boolean;
    setHidden: (hidden: boolean) => void;
} {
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
