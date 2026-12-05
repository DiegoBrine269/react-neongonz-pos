// Datos de prueba con la forma que devuelve el backend.

// Catálogo real de order_statuses (IDs fijos, ver OrderStatusSeeder)
export const statuses = [
    { id: 1, name: 'Pendiente de pago' },
    { id: 2, name: 'Por confirmar diseño' },
    { id: 3, name: 'En proceso' },
    { id: 4, name: 'Lista para entrega' },
    { id: 5, name: 'Finalizada' },
    { id: 6, name: 'Cancelada' },
];

export const paymentMethods = [
    { value: 'efectivo', label: 'Efectivo' },
    { value: 'transferencia', label: 'Transferencia' },
];

export const units = [{ id: 1, name: 'Pieza', symbol: 'pz' }];

// Un producto por medidas (m²) y uno por pieza
export const products = [
    {
        id: 10,
        name: 'Letrero neón',
        price: '1500.00',
        unit_id: 1,
        is_active: true,
        requires_dimensions: true,
    },
    {
        id: 11,
        name: 'Taza',
        price: '120.00',
        unit_id: 1,
        is_active: true,
        requires_dimensions: false,
    },
];

export const customers = [
    {
        id: 1,
        first_name: 'Ana',
        last_name: 'López',
        email: 'ana@x.com',
        phone: '55 1111-2222',
    },
    {
        id: 2,
        first_name: 'Luis',
        last_name: 'Pérez',
        email: null,
        phone: '5533334444',
    },
];
