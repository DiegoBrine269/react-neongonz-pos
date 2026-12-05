// Datos de prueba con la forma que devuelve el backend.

export const statuses = [
    { id: 1, name: 'En curso' },
    { id: 2, name: 'Para entrega' },
    { id: 4, name: 'Cancelado' },
];

export const paymentMethods = [
    { value: 'efectivo', label: 'Efectivo' },
    { value: 'transferencia', label: 'Transferencia' },
];

const ana = {
    id: 1,
    first_name: 'Ana',
    last_name: 'López',
    email: 'ana@x.com',
    phone: '5512345678',
};
const luis = {
    id: 2,
    first_name: 'Luis',
    last_name: 'Pérez',
    email: null,
    phone: '5598765432',
};

/** Fila del listado (GET /orders). */
export const listRow = (overrides = {}) => ({
    id: 12,
    order_date: '2026-12-01',
    total: '1000.00',
    paid: '400.00',
    items_count: 2,
    order_status_id: 1,
    customer: ana,
    status: statuses[0],
    ...overrides,
});

/** Respuesta paginada de Laravel. */
export const page = (rows, { current_page = 1, last_page = 1 } = {}) => ({
    data: rows,
    current_page,
    last_page,
    per_page: 20,
    total: rows.length + (last_page - 1) * 20,
});

export const listRows = [
    listRow(),
    listRow({
        id: 11,
        order_date: '2026-11-20',
        total: '500.00',
        paid: '500.00',
        items_count: 1,
        customer: luis,
        status: statuses[1],
        order_status_id: 2,
    }),
];

/** Detalle (GET /orders/{id}). */
export const detail = (overrides = {}) => ({
    ...listRow(),
    customer: ana,
    items: [
        {
            id: 100,
            product_id: 5,
            quantity: '2.00',
            width: '60.00',
            height: '40.00',
            unit_price: '1500.00',
            subtotal: '720.00',
            notes: 'Rosa neón',
            artwork_url: 'http://localhost/storage/artworks/a.pdf',
            product: { id: 5, name: 'Letrero neón', unit: { symbol: 'pz' } },
        },
        {
            id: 101,
            product_id: 6,
            quantity: '1.00',
            width: '0.00',
            height: '0.00',
            unit_price: '280.00',
            subtotal: '280.00',
            notes: null,
            artwork_url: null,
            product: { id: 6, name: 'Instalación', unit: { symbol: 'srv' } },
        },
    ],
    payments: [
        {
            id: 50,
            order_id: 12,
            amount: '400.00',
            payment_date: '2026-12-01',
            method: 'efectivo',
            reference: 'Recibo 1',
            notes: null,
        },
    ],
    ...overrides,
});

/** Estaciones (GET /stations): cada una con su línea, y la línea con su sistema. */
const metro = { id: 1, name: 'Metro', icon: 'metro.png' };
const metrobus = { id: 2, name: 'Metrobús', icon: 'metrobus.png' };
export const stations = [
    {
        id: 7,
        name: 'Zócalo',
        transport_line_id: 2,
        transport_line: {
            id: 2,
            line_number: '02',
            color: '#00529B',
            transport_system_id: 1,
            transport_system: metro,
        },
    },
    {
        id: 8,
        name: 'Zapata',
        transport_line_id: 3,
        transport_line: {
            id: 3,
            line_number: '12',
            color: '#B9975B',
            transport_system_id: 1,
            transport_system: metro,
        },
    },
    {
        id: 9,
        name: 'Indios Verdes',
        transport_line_id: 4,
        transport_line: {
            id: 4,
            line_number: '1',
            color: null,
            transport_system_id: 2,
            transport_system: metrobus,
        },
    },
];

/** Entrega con la forma de GET /orders/{id}. */
export const delivery = (overrides = {}) => ({
    id: 30,
    order_id: 12,
    station_id: 7,
    delivery_datetime: '2026-12-05 15:30',
    station: stations[0],
    ...overrides,
});

/** Catálogo de productos (GET /products) para agregar a una orden. */
export const catalog = [
    {
        id: 5,
        name: 'Letrero neón',
        price: '1500.00',
        unit_id: 1,
        is_active: true,
        requires_dimensions: true,
    },
    {
        id: 6,
        name: 'Instalación',
        price: '280.00',
        unit_id: 1,
        is_active: true,
        requires_dimensions: false,
    },
    {
        id: 7,
        name: 'Taza',
        price: '120.00',
        unit_id: 1,
        is_active: true,
        requires_dimensions: false,
    },
    {
        id: 8,
        name: 'Descontinuado',
        price: '10.00',
        unit_id: 1,
        is_active: false,
        requires_dimensions: false,
    },
];
