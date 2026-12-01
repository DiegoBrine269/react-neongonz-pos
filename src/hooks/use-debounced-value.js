import { useEffect, useState } from 'react';

/** Devuelve `value` cuando deja de cambiar durante `delay` ms. */
export function useDebouncedValue(value, delay = 250) {
    const [debounced, setDebounced] = useState(value);

    useEffect(() => {
        const timer = setTimeout(() => setDebounced(value), delay);
        return () => clearTimeout(timer);
    }, [value, delay]);

    return debounced;
}
