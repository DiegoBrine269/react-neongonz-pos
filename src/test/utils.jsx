// Utilidades de prueba: exporta helpers además de componentes.
/* eslint-disable react-refresh/only-export-components */
import { render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { Toaster } from '@/components/ui/sonner';

/**
 * Renderiza `element` en la ruta `path` (patrón, p. ej. "/orders/:id"),
 * navegando a `url`. Incluye React Query (sin reintentos) y el Toaster.
 * `screen.getByTestId('location')` muestra la URL actual.
 */
export function renderRoute(element, { path = '/', url = path } = {}) {
    const queryClient = new QueryClient({
        defaultOptions: {
            queries: { retry: false },
            mutations: { retry: false },
        },
    });

    return render(
        <QueryClientProvider client={queryClient}>
            <MemoryRouter initialEntries={[url]}>
                <Routes>
                    <Route path={path} element={element} />
                    <Route path="*" element={null} />
                </Routes>
                <LocationDisplay />
            </MemoryRouter>
            <Toaster />
        </QueryClientProvider>
    );
}

function LocationDisplay() {
    const location = useLocation();
    return (
        <div data-testid="location" hidden>
            {location.pathname + location.search}
        </div>
    );
}

/**
 * Implementación de `api.get` a partir de un mapa { '/ruta': datos | (params) => datos }.
 * Las rutas que no existan responden 404, como Laravel.
 */
export function fakeGet(routes) {
    return (url, config) => {
        const handler = routes[url];
        if (handler === undefined) {
            return Promise.reject({ response: { status: 404, data: {} } });
        }
        const data =
            typeof handler === 'function'
                ? handler(config?.params ?? {})
                : handler;
        return Promise.resolve({ data });
    };
}

/** Error de axios con la forma de Laravel. */
export function httpError(status, data = {}) {
    return { response: { status, data } };
}

/** FormData → objeto plano, para comparar lo que se envía en multipart. */
export function formDataToObject(fd) {
    return Object.fromEntries(fd.entries());
}
