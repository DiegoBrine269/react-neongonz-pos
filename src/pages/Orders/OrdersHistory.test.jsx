import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fakeGet, httpError, renderRoute } from '@/test/utils';
import { listRows, page, statuses } from './fixtures';
import OrdersHistory from './OrdersHistory';

const api = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/lib/api', () => ({ api }));

const ordersCalls = () =>
    api.get.mock.calls
        .filter(([url]) => url === '/orders')
        .map(([, c]) => c.params);

function setup({ orders = () => page(listRows), url = '/sales/history' } = {}) {
    api.get.mockImplementation(
        fakeGet({ '/orders': orders, '/order-statuses': statuses })
    );
    renderRoute(<OrdersHistory />, { path: '/sales/history', url });
    return userEvent.setup();
}

describe('OrdersHistory', () => {
    // Con llaves: si beforeEach devuelve una función, Vitest la ejecuta como limpieza
    beforeEach(() => {
        api.get.mockReset();
    });

    it('lista las cotizaciones con cliente, estado, total y saldo', async () => {
        setup();

        const row12 = (await screen.findByText('#12')).closest('tr');
        expect(within(row12).getByText('Ana López')).toBeInTheDocument();
        expect(within(row12).getByText('2 productos')).toBeInTheDocument();
        expect(within(row12).getByText('En curso')).toBeInTheDocument();
        expect(within(row12).getByText('$1,000.00')).toBeInTheDocument();
        expect(within(row12).getByText('$600.00')).toBeInTheDocument(); // saldo

        const row11 = screen.getByText('#11').closest('tr');
        expect(within(row11).getByText('Pagada')).toBeInTheDocument();
        expect(within(row11).getByText('1 producto')).toBeInTheDocument();

        expect(screen.getByText('2 cotizaciones')).toBeInTheDocument();
    });

    it('navega al detalle al hacer clic en la fila', async () => {
        const user = setup();
        await user.click(await screen.findByText('Ana López'));
        expect(screen.getByTestId('location')).toHaveTextContent(
            '/sales/history/12'
        );
    });

    it('busca con retraso y guarda el filtro en la URL', async () => {
        const user = setup();
        await screen.findByText('#12');

        await user.type(screen.getByLabelText('Buscar cotizaciones'), 'ana');

        await waitFor(() =>
            expect(ordersCalls().at(-1)).toEqual({ search: 'ana', page: 1 })
        );
        // Una sola petición con el texto completo, no una por letra
        expect(ordersCalls().filter((p) => p.search)).toHaveLength(1);
        expect(screen.getByTestId('location')).toHaveTextContent(
            '/sales/history?search=ana'
        );
    });

    it('lee los filtros de la URL y permite limpiarlos', async () => {
        const user = setup({
            url: '/sales/history?payment_status=pending&from=2026-12-01&page=2',
        });

        await waitFor(() =>
            expect(ordersCalls()[0]).toEqual({
                payment_status: 'pending',
                from: '2026-12-01',
                page: 2,
            })
        );
        expect(screen.getByLabelText('Desde')).toHaveValue('2026-12-01');

        await user.click(
            await screen.findByRole('button', { name: /Limpiar/ })
        );
        await waitFor(() => expect(ordersCalls().at(-1)).toEqual({ page: 1 }));
        expect(screen.getByTestId('location')).toHaveTextContent(
            /^\/sales\/history$/
        );
    });

    it('cambiar un filtro de fecha regresa a la página 1', async () => {
        const user = setup({ url: '/sales/history?page=3' });
        const to = await screen.findByLabelText('Hasta');

        await user.type(to, '2026-12-31');

        await waitFor(() =>
            expect(ordersCalls().at(-1)).toEqual({ to: '2026-12-31', page: 1 })
        );
    });

    it('pagina con Anterior / Siguiente', async () => {
        const user = setup({
            orders: (params) =>
                page(listRows, { current_page: params.page, last_page: 3 }),
        });

        expect(await screen.findByText('Página 1 de 3')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /Anterior/ })).toBeDisabled();

        await user.click(screen.getByRole('button', { name: /Siguiente/ }));
        expect(await screen.findByText('Página 2 de 3')).toBeInTheDocument();
        expect(ordersCalls().at(-1)).toEqual({ page: 2 });
    });

    it('muestra un estado vacío sin cotizaciones', async () => {
        setup({ orders: () => page([]) });
        expect(
            await screen.findByText('Aún no hay cotizaciones')
        ).toBeInTheDocument();
        expect(
            screen.getAllByRole('link', { name: /Nueva cotización/ })
        ).not.toHaveLength(0);
    });

    it('muestra "Sin resultados" cuando hay filtros', async () => {
        setup({ orders: () => page([]), url: '/sales/history?search=zzz' });
        expect(await screen.findByText('Sin resultados')).toBeInTheDocument();
    });

    it('permite reintentar si falla la carga', async () => {
        let fail = true;
        const user = setup({
            orders: () => {
                if (fail)
                    throw httpError(500, { message: 'Error del servidor' });
                return page(listRows);
            },
        });

        expect(
            await screen.findByText('Error del servidor')
        ).toBeInTheDocument();
        fail = false;
        await user.click(screen.getByRole('button', { name: /Reintentar/ }));
        expect(await screen.findByText('#12')).toBeInTheDocument();
    });
});
