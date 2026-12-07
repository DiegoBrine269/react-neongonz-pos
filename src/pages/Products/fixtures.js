// Datos de prueba con la forma que devuelve el backend.

export const units = [
    { id: 1, name: 'Pieza', symbol: 'pz', products_count: 2 },
    { id: 2, name: 'Metro cuadrado', symbol: 'm²', products_count: 0 },
];

export const categories = [
    {
        id: 3,
        name: 'Neón',
        description: 'Letreros de neón flex',
        is_active: true,
        products_count: 1,
    },
    {
        id: 4,
        name: 'Acrílico',
        description: null,
        is_active: false,
        products_count: 1,
    },
    {
        id: 5,
        name: 'Vinil',
        description: null,
        is_active: true,
        products_count: 0,
    },
];

export const products = [
    {
        id: 10,
        name: 'Letrero neón',
        sku: 'NEON-1',
        photo_url: 'https://signed.test/products/neon.jpg?expires=1',
        description: null,
        price: '150.00',
        cost: '80.00',
        product_category_id: 3,
        unit_id: 2,
        is_active: true,
        // Lo calcula el backend: su unidad es m²
        requires_dimensions: true,
        category: categories[0],
        unit: units[1],
    },
    {
        id: 11,
        name: 'Caja de luz',
        sku: null,
        photo_url: null,
        description: 'Acrílico con LED',
        price: null,
        cost: null,
        product_category_id: 4,
        unit_id: 1,
        is_active: false,
        category: categories[1],
        unit: units[0],
    },
    {
        id: 12,
        name: 'Oferta especial',
        sku: 'OF-1',
        photo_url: null,
        description: null,
        price: '50.00',
        cost: '60.00', // margen negativo
        product_category_id: 3,
        unit_id: 1,
        is_active: true,
        category: categories[0],
        unit: units[0],
    },
];
