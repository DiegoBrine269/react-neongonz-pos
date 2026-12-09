/** Respuesta de GET /dashboard para las pruebas (hoy = 2026-12-09). */

const period = (overrides = {}) => ({
    collected: '0.00',
    payments_count: 0,
    orders_count: 0,
    sold: '0.00',
    average_ticket: '0.00',
    ...overrides,
});

/** 30 días que terminan el 2026-12-09, con movimientos en algunos. */
export function dailyFixture(values = {}) {
    const days = [];
    for (let i = 29; i >= 0; i--) {
        const date = new Date(2026, 11, 9 - i).toLocaleDateString('en-CA');
        days.push({
            date,
            collected: '0.00',
            sold: '0.00',
            orders: 0,
            ...values[date],
        });
    }
    return days;
}

export const ana = { id: 1, first_name: 'Ana', last_name: 'López' };
export const luis = { id: 2, first_name: 'Luis', last_name: 'Pérez' };

export function dashboardFixture(overrides = {}) {
    return {
        date: '2026-12-09',
        today: period({
            collected: '1250.00',
            payments_count: 3,
            orders_count: 2,
            sold: '1800.00',
            average_ticket: '900.00',
        }),
        yesterday: period({
            collected: '1000.00',
            payments_count: 1,
            orders_count: 2,
            sold: '500.00',
        }),
        month: period({
            collected: '8400.00',
            payments_count: 12,
            orders_count: 9,
            sold: '12600.00',
            average_ticket: '1400.00',
        }),
        previous_month: period({ collected: '12000.00', orders_count: 7 }),
        receivable: { amount: '3550.00', orders_count: 4 },
        daily: dailyFixture({
            '2026-12-01': { collected: '2400.00', sold: '3000.00', orders: 2 },
            '2026-12-08': { collected: '1000.00', sold: '500.00', orders: 2 },
            '2026-12-09': { collected: '1250.00', sold: '1800.00', orders: 2 },
        }),
        payment_methods: [
            {
                method: 'transferencia',
                label: 'Transferencia',
                amount: '6000.00',
                payments: 5,
            },
            {
                method: 'efectivo',
                label: 'Efectivo',
                amount: '2400.00',
                payments: 7,
            },
        ],
        pipeline: [
            { id: 1, name: 'Pendiente de pago', orders: 3 },
            { id: 2, name: 'Por confirmar diseño', orders: 1 },
            { id: 3, name: 'En proceso', orders: 5 },
            { id: 4, name: 'Lista para entrega', orders: 0 },
        ],
        top_products: [
            {
                product_id: 5,
                name: 'Letrero neón',
                amount: '9000.00',
                quantity: '6.00',
                orders: 5,
            },
            {
                product_id: 7,
                name: 'Taza',
                amount: '1200.00',
                quantity: '10.00',
                orders: 2,
            },
        ],
        recent_orders: [
            {
                id: 21,
                order_date: '2026-12-09',
                total: '1500.00',
                paid: '1500.00',
                customer: ana,
                status: { id: 3, name: 'En proceso' },
            },
            {
                id: 20,
                order_date: '2026-12-09',
                total: '300.00',
                paid: null,
                customer: luis,
                status: { id: 1, name: 'Pendiente de pago' },
            },
        ],
        upcoming_deliveries: [
            {
                id: 3,
                order_id: 21,
                delivery_datetime: '2026-12-09 17:30',
                order: { id: 21, customer: ana },
                station: {
                    id: 9,
                    name: 'Zócalo',
                    transport_line: {
                        line_number: '2',
                        color: '#0055a5',
                        transport_system: { name: 'Metro' },
                    },
                },
            },
            {
                id: 4,
                order_id: 18,
                delivery_datetime: '2026-12-11 10:00',
                order: { id: 18, customer: luis },
                station: { id: 10, name: 'Zapata', transport_line: null },
            },
        ],
        ...overrides,
    };
}
