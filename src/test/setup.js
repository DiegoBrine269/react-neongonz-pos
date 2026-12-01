import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

// Sin `globals: true`, Testing Library no limpia el DOM entre pruebas.
afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

// APIs del navegador que jsdom no trae y que usan sonner / Base UI.
window.matchMedia ??= (query) => ({
    matches: false,
    media: query,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
    onchange: null,
    dispatchEvent: () => false,
});

globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
};

Element.prototype.scrollIntoView ??= function () {};
