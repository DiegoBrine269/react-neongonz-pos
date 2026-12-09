import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fakeGet, renderRoute } from '@/test/utils';
import Dashboard from './Dashboard';
import { dailyFixture, dashboardFixture } from './fixtures';

const api = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/lib/api', () => ({ api }));

function setup(data = dashboardFixture()) {
    const user = userEvent.setup();
    api.get.mockImplementation(fakeGet({ '/dashboard': data }));
    renderRoute(<Dashboard />);
    return user;
}

/** Tarjeta de indicador por su etiqueta. */
const stat = (label) => screen.getByText(label).closest('[data-slot="card"]');

describe('Dashboard', () => {
    beforeEach(() => {
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(new Date(2026, 11, 9, 10, 0));
        api.get.mockReset();
    });

    it('pide los datos con la fecha local de hoy', async () => {
        setup();
        expect(
            await screen.findByText('Resumen al 9 dic 2026')
        ).toBeInTheDocument();
        expect(api.get).toHaveBeenCalledWith('/dashboard', {
            params: { date: '2026-12-09' },
        });
    });

    it('muestra cobrado y órdenes de hoy comparados con ayer', async () => {
        setup();
        await screen.findByText('Cobrado hoy');

        const collected = stat('Cobrado hoy');
        expect(collected).toHaveTextContent('$1,250.00');
        expect(collected).toHaveTextContent('3 pagos');
        expect(collected).toHaveTextContent('+25% vs. ayer ($1,000.00)');

        const orders = stat('Órdenes de hoy');
        expect(orders).toHaveTextContent('2');
        expect(orders).toHaveTextContent('Vendido $1,800.00');
        expect(orders).toHaveTextContent('Igual que ayer');
    });

    it('compara el mes con el mismo tramo del mes pasado y muestra lo por cobrar', async () => {
        setup();
        await screen.findByText('Cobrado en el mes');

        const month = stat('Cobrado en el mes');
        expect(month).toHaveTextContent('$8,400.00');
        expect(month).toHaveTextContent(
            '9 órdenes · ticket promedio $1,400.00'
        );
        expect(month).toHaveTextContent(
            '−30% vs. el mismo tramo de noviembre ($12,000.00)'
        );

        const receivable = stat('Por cobrar');
        expect(receivable).toHaveTextContent('$3,550.00');
        expect(receivable).toHaveTextContent('4 órdenes con saldo');
        expect(
            within(receivable).getByRole('link', {
                name: /Ver órdenes con saldo/,
            })
        ).toHaveAttribute('href', '/orders?payment_status=pending');
    });

    it('si ayer fue 0 no calcula porcentaje', async () => {
        setup(
            dashboardFixture({
                yesterday: {
                    collected: '0.00',
                    payments_count: 0,
                    orders_count: 0,
                    sold: '0.00',
                    average_ticket: '0.00',
                },
            })
        );
        await screen.findByText('Cobrado hoy');
        expect(stat('Cobrado hoy')).toHaveTextContent('Ayer: $0.00');
    });

    it('grafica lo cobrado por día y cambia a lo vendido', async () => {
        const user = setup();
        expect(await screen.findByText('Cobrado por día')).toBeInTheDocument();
        // 2400 + 1000 + 1250 = 4650 en 30 días
        expect(
            screen.getByText(
                /Últimos 30 días: \$4,650\.00 · promedio \$155\.00 al día/
            )
        ).toBeInTheDocument();
        expect(screen.getAllByTestId('daily-bar')).toHaveLength(3);

        await user.click(screen.getByRole('button', { name: 'Vendido' }));
        expect(screen.getByText('Vendido por día')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Vendido' })).toHaveAttribute(
            'aria-pressed',
            'true'
        );
        // 3000 + 500 + 1800 = 5300
        expect(
            screen.getByText(/Últimos 30 días: \$5,300\.00/)
        ).toBeInTheDocument();
    });

    it('al pasar el mouse por un día muestra su detalle', async () => {
        setup();
        const chart = await screen.findByRole('list', {
            name: 'Cobrado por día',
        });
        const day = within(chart).getByRole('listitem', {
            name: 'mar 1 de dic: $2,400.00',
        });

        fireEvent.mouseEnter(day);

        const tooltip = screen.getByRole('tooltip');
        expect(tooltip).toHaveTextContent('mar 1 de dic');
        expect(tooltip).toHaveTextContent('Cobrado$2,400.00');
        expect(tooltip).toHaveTextContent('Vendido$3,000.00');
        expect(tooltip).toHaveTextContent('Órdenes2');
    });

    it('la gráfica también se ve como tabla', async () => {
        const user = setup();
        await screen.findByText('Cobrado por día');

        await user.click(
            screen.getByRole('button', { name: 'Ver como tabla' })
        );

        const row = screen.getByRole('row', { name: /mar 1 de dic/ });
        expect(row).toHaveTextContent('$2,400.00');
        expect(row).toHaveTextContent('$3,000.00');
        // Del más reciente al más viejo
        expect(screen.getAllByRole('row')[1]).toHaveTextContent('mié 9 de dic');
    });

    it('sin movimientos no dibuja barras', async () => {
        setup(dashboardFixture({ daily: dailyFixture() }));
        await screen.findByText('Cobrado por día');
        expect(screen.queryAllByTestId('daily-bar')).toHaveLength(0);
        expect(
            screen.getByText(/Últimos 30 días: \$0\.00/)
        ).toBeInTheDocument();
    });

    it('órdenes en curso por estado, con enlace al historial filtrado', async () => {
        setup();
        const list = await screen.findByRole('list', {
            name: 'Órdenes en curso por estado',
        });
        expect(
            screen.getByText('9 sin finalizar, por estado')
        ).toBeInTheDocument();
        expect(
            within(list).getByRole('link', { name: 'En proceso' })
        ).toHaveAttribute('href', '/orders?order_status_id=3');
        expect(within(list).getAllByRole('listitem')[2]).toHaveTextContent(
            'En proceso5'
        );
    });

    it('métodos de pago y productos más vendidos del mes', async () => {
        setup();
        const methods = await screen.findByRole('list', {
            name: 'Cobrado por método de pago',
        });
        expect(within(methods).getAllByRole('listitem')[0]).toHaveTextContent(
            'Transferencia$6,000.00'
        );
        expect(within(methods).getAllByRole('listitem')[0]).toHaveAttribute(
            'title',
            '5 pagos'
        );

        const top = screen.getByRole('list', {
            name: 'Productos más vendidos',
        });
        expect(within(top).getAllByRole('listitem')[0]).toHaveTextContent(
            'Letrero neón$9,000.00'
        );
        expect(within(top).getAllByRole('listitem')[1]).toHaveAttribute(
            'title',
            '10 en 2 órdenes'
        );
    });

    it('últimas órdenes: saldo y enlace al detalle', async () => {
        const user = setup();
        const link = await screen.findByRole('link', { name: '#20' });
        const row = link.closest('tr');
        expect(row).toHaveTextContent('Luis Pérez');
        expect(row).toHaveTextContent('Pendiente de pago');
        expect(row).toHaveTextContent('$300.00');
        expect(
            screen.getByRole('link', { name: '#21' }).closest('tr')
        ).toHaveTextContent('Pagada');

        await user.click(within(row).getByText('Luis Pérez'));
        await waitFor(() =>
            expect(screen.getByTestId('location')).toHaveTextContent(
                /^\/orders\/20$/
            )
        );
    });

    it('próximas entregas con fecha, cliente y estación', async () => {
        setup();
        const list = await screen.findByRole('list', {
            name: 'Próximas entregas',
        });
        const [today, later] = within(list).getAllByRole('link');

        expect(today).toHaveAttribute('href', '/orders/21');
        expect(today).toHaveTextContent('9 dic 2026, 17:30 h');
        expect(today).toHaveTextContent('Hoy');
        expect(today).toHaveTextContent('#21 · Ana López');
        expect(today).toHaveTextContent(/Zócalo · Metro\s*·\s*Línea 2/);

        expect(later).toHaveTextContent('11 dic 2026, 10:00 h');
        expect(later).not.toHaveTextContent('Hoy');
    });

    it('sin datos muestra mensajes vacíos', async () => {
        setup(
            dashboardFixture({
                payment_methods: [],
                top_products: [],
                recent_orders: [],
                upcoming_deliveries: [],
            })
        );
        expect(
            await screen.findByText('Aún no hay pagos este mes.')
        ).toBeInTheDocument();
        expect(
            screen.getByText('Aún no hay ventas este mes.')
        ).toBeInTheDocument();
        expect(
            screen.getByText('No hay entregas programadas.')
        ).toBeInTheDocument();
        expect(
            screen.getByRole('link', { name: 'Crea la primera' })
        ).toHaveAttribute('href', '/orders/new');
    });

    it('si falla, permite reintentar', async () => {
        api.get.mockRejectedValue({ response: { status: 500, data: {} } });
        renderRoute(<Dashboard />);
        expect(
            await screen.findByText('No se pudo cargar la información')
        ).toBeInTheDocument();
        expect(
            screen.getByRole('button', { name: 'Reintentar' })
        ).toBeInTheDocument();
    });
});
