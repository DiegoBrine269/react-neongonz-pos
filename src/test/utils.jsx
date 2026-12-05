// Utilidades de prueba: exporta helpers además de componentes.
/* eslint-disable react-refresh/only-export-components */
import { fireEvent, render, screen, within } from '@testing-library/react';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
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

/**
 * Elige `ymd` (YYYY-MM-DD) en un DatePicker/DateTimePicker: abre el
 * calendario con `trigger`, navega hasta el mes y pulsa el día. Con `time`
 * ("HH:mm") también cambia la hora del DateTimePicker.
 */
export async function pickDate(user, trigger, ymd, time) {
    const [y, m, d] = ymd.split('-').map(Number);
    const target = new Date(y, m - 1, d);
    const label = format(target, 'PPPP', { locale: es });

    await user.click(trigger);
    const calendar = (await screen.findByRole('grid')).closest(
        '[data-slot=calendar]'
    );
    const wanted = y * 12 + m;

    for (let i = 0; i < 60; i++) {
        // data-day de un día del mes mostrado: "d/m/aaaa"
        const [, sm, sy] = calendar
            .querySelector('td:not([data-outside]) [data-day]')
            .dataset.day.split('/')
            .map(Number);
        const shown = sy * 12 + sm;
        if (shown === wanted) break;
        await user.click(
            within(calendar).getByRole('button', {
                name: shown > wanted ? /previous month/i : /next month/i,
            })
        );
    }

    const day = within(calendar)
        .getAllByRole('button', { name: (n) => n.includes(label) })
        .find((b) => !b.closest('td[data-outside]'));
    await user.click(day);

    if (time) {
        fireEvent.change(screen.getByLabelText('Hora'), {
            target: { value: time },
        });
    }
}
