import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { TooltipProvider } from '@/components/ui/tooltip';
import { useAuthStore } from '@/store/auth';
import { fakeGet } from '@/test/utils';
import App from './App';

const api = vi.hoisted(() => ({
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
}));
vi.mock('@/lib/api', () => ({ api }));

/** Monta la app completa (BrowserRouter) en `url` con sesión iniciada. */
function renderApp(url) {
    window.history.pushState({}, '', url);
    const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });
    return render(
        <QueryClientProvider client={queryClient}>
            <TooltipProvider>
                <App />
            </TooltipProvider>
        </QueryClientProvider>
    );
}

const pathname = () => window.location.pathname;

describe('App › rutas de órdenes', () => {
    beforeEach(() => {
        api.get.mockImplementation(
            fakeGet({
                '/orders': {
                    data: [],
                    total: 0,
                    current_page: 1,
                    last_page: 1,
                },
                '/order-statuses': [],
                '/payment-methods': [],
                '/customers': [],
                '/products': [],
                '/units': [],
            })
        );
        useAuthStore.setState({
            token: 'token',
            user: { id: 1, name: 'Ana', is_active: true },
        });
    });

    it('/orders es el historial', async () => {
        renderApp('/orders');
        expect(
            await screen.findByRole('heading', { name: 'Historial de órdenes' })
        ).toBeInTheDocument();
    });

    it('/orders/new es la nueva orden', async () => {
        renderApp('/orders/new');
        expect(
            await screen.findByRole('button', { name: 'Guardar cotización' })
        ).toBeInTheDocument();
    });

    it('/orders/:id es el detalle', async () => {
        renderApp('/orders/12');
        await waitFor(() =>
            expect(api.get.mock.calls.map(([url]) => url)).toContain(
                '/orders/12'
            )
        );
        expect(pathname()).toBe('/orders/12');
    });

    it.each([
        ['/sales', '/orders/new'],
        ['/sales/history', '/orders'],
        ['/sales/history/12', '/orders/12'],
    ])('la ruta vieja %s redirige a %s', async (from, to) => {
        renderApp(from);
        await waitFor(() => expect(pathname()).toBe(to));
    });
});
