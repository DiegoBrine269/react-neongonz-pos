import { describe, expect, it } from 'vitest';
import {
    allowedStatusIds,
    deliveryFee,
    emptyDelivery,
    emptyPayment,
    itemArea,
    itemExactSubtotal,
    itemSubtotal,
    orderSchema,
    orderSummary,
    orderTotal,
    roundUpToStep,
    STATUS_WITH_DEPOSIT,
    STATUS_WITHOUT_DEPOSIT,
    toFormData,
} from './orderSchema';

/** Partida de un producto que se cobra por pieza (sin medidas). */
const item = (overrides = {}) => ({
    product_id: 5,
    quantity: 1,
    width: 0,
    height: 0,
    unit_price: 100,
    notes: '',
    ...overrides,
});

const order = (overrides = {}) => ({
    customer_id: 1,
    order_date: '2026-12-01',
    order_status_id: 1,
    items: [item()],
    payment: emptyPayment,
    delivery: emptyDelivery,
    ...overrides,
});

const issues = (values) =>
    orderSchema.safeParse(values).error?.issues.map((i) => i.path.join('.')) ??
    [];

/** Partida de un producto que se cotiza por medidas. */
const areaItem = (overrides = {}) =>
    item({ requires_dimensions: true, ...overrides });

describe('itemSubtotal (debe coincidir con OrderItem::calculateSubtotal)', () => {
    it.each([
        [
            '60×40 cm, 2 × $1500',
            { width: 60, height: 40, quantity: 2, unit_price: 1500 },
            720,
        ],
        [
            '250×120 cm, 3 × $1234.56',
            { width: 250, height: 120, quantity: 3, unit_price: 1234.56 },
            11115, // 11,111.04 → múltiplo de 5
        ],
        [
            '33.33×33.33 cm: 11.11 → 15',
            { width: 33.33, height: 33.33, unit_price: 100 },
            15,
        ],
        [
            'sin medidas: 1.5 × $99.99 = 149.99 → 150',
            { quantity: 1.5, unit_price: 99.99 },
            150,
        ],
        ['solo ancho: por pieza', { width: 50, quantity: 3 }, 300],
        ['solo alto: por pieza', { height: 50, quantity: 3 }, 300],
        [
            'valores enormes sin perder precisión',
            { width: 1000, height: 1000, quantity: 100, unit_price: 50000 },
            500000000,
        ],
    ])('por medidas, %s', (_, values, expected) => {
        expect(itemSubtotal(areaItem(values))).toBe(expected);
    });

    it('si el producto no se cotiza por medidas, las ignora', () => {
        expect(
            itemSubtotal(
                item({ width: 60, height: 40, quantity: 2, unit_price: 1500 })
            )
        ).toBe(3000);
        expect(itemArea(item({ width: 60, height: 40 }))).toBeNull();
    });

    it('trata campos vacíos o NaN como 0', () => {
        expect(itemSubtotal(item({ quantity: NaN }))).toBe(0);
        expect(itemSubtotal(item({ unit_price: '' }))).toBe(0);
    });

    it('calcula el área en m² solo con ambas medidas', () => {
        expect(itemArea(areaItem({ width: 60, height: 40 }))).toBeCloseTo(0.24);
        expect(itemArea(areaItem({ width: 60 }))).toBeNull();
    });

    it('suma el total en centavos', () => {
        expect(
            orderTotal([
                areaItem({
                    width: 60,
                    height: 40,
                    quantity: 2,
                    unit_price: 1500,
                }),
                item({ quantity: 1.5, unit_price: 99.99 }),
            ])
        ).toBe(870); // 720 + 150
    });
});

describe('redondeo a múltiplo de $5 (debe coincidir con OrderItem::roundUpToStep)', () => {
    it.each([
        [0, 0],
        [0.01, 5],
        [10, 10],
        [10.01, 15],
        [14.99, 15],
        [151, 155],
        [153, 155],
        [11111.04, 11115],
    ])('%s → %s', (amount, expected) => {
        expect(roundUpToStep(amount)).toBe(expected);
    });

    it.each([
        ['por pieza exacto', item({ quantity: 3, unit_price: 100 }), 300],
        ['2 × $76 = 152', item({ quantity: 2, unit_price: 76 }), 155],
        [
            'por m², 1.2 × 0.8 × 2 × $100 = 192',
            areaItem({ width: 120, height: 80, quantity: 2, unit_price: 100 }),
            195,
        ],
        ['precio 0', item({ unit_price: 0 }), 0],
    ])('itemSubtotal: %s → $%s', (_, values, expected) => {
        expect(itemSubtotal(values)).toBe(expected);
    });

    it('itemExactSubtotal da el cálculo antes de redondear', () => {
        expect(itemExactSubtotal(item({ quantity: 2, unit_price: 76 }))).toBe(
            152
        );
        expect(
            itemExactSubtotal(item({ quantity: 1.5, unit_price: 99.99 }))
        ).toBe(149.99);
    });

    it('el máximo de decimal(10,2) se revisa con el subtotal ya redondeado', () => {
        // $99,999,995.01 → $100,000,000: ya no cabe
        expect(
            issues(order({ items: [item({ unit_price: 99999995.01 })] }))
        ).toEqual(['items.0.subtotal']);
        expect(
            issues(order({ items: [item({ unit_price: 99999995 })] }))
        ).toEqual([]);
    });
});

describe('orderSchema', () => {
    it('acepta una cotización válida', () => {
        expect(issues(order())).toEqual([]);
    });

    it('exige cliente, estado y al menos un producto', () => {
        expect(
            issues(
                order({ customer_id: null, order_status_id: null, items: [] })
            )
        ).toEqual(['customer_id', 'order_status_id', 'items']);
    });

    it('limita a 2 decimales', () => {
        expect(
            issues(order({ items: [areaItem({ width: 10.125, height: 5 })] }))
        ).toEqual(['items.0.width']);
    });

    describe('medidas', () => {
        const itemIssues = (values) =>
            orderSchema
                .safeParse(order({ items: [values] }))
                .error?.issues.map((i) => [i.path.join('.'), i.message]) ?? [];

        it('un producto por pieza no las pide', () => {
            expect(itemIssues(item({ width: NaN, height: '' }))).toEqual([]);
        });

        it.each([
            ['vacías', { width: '', height: NaN }],
            ['en 0', { width: 0, height: 0 }],
            ['negativas', { width: -1, height: -5 }],
        ])('un producto por medidas exige ancho y alto (%s)', (_, dims) => {
            expect(itemIssues(areaItem(dims))).toEqual([
                [
                    'items.0.width',
                    'Escribe el ancho: este producto se cotiza por medidas.',
                ],
                [
                    'items.0.height',
                    'Escribe el alto: este producto se cotiza por medidas.',
                ],
            ]);
        });

        it('acepta un producto por medidas con ancho y alto', () => {
            expect(itemIssues(areaItem({ width: 60, height: 40 }))).toEqual([]);
        });
    });

    it('rechaza un subtotal que no cabe en decimal(10,2), sin repetir el error en el total', () => {
        expect(
            issues(
                order({
                    items: [
                        areaItem({
                            width: 10000,
                            height: 10000,
                            quantity: 10,
                            unit_price: 99999,
                        }),
                    ],
                })
            )
        ).toEqual(['items.0.subtotal']);
    });

    it('rechaza un total que no cabe aunque cada partida sí', () => {
        expect(
            issues(
                order({
                    items: [
                        item({ unit_price: 60000000 }),
                        item({ unit_price: 60000000 }),
                    ],
                })
            )
        ).toEqual(['total']);
    });

    describe('anticipo', () => {
        const withPayment = (payment) =>
            order({
                order_status_id: 2, // con anticipo no puede ser "Pendiente de pago"
                payment: {
                    ...emptyPayment,
                    enabled: true,
                    method: 'efectivo',
                    ...payment,
                },
            });

        it('se ignora si está desactivado', () => {
            expect(
                issues(order({ payment: { ...emptyPayment, amount: NaN } }))
            ).toEqual([]);
        });

        it('acepta hasta el total', () => {
            expect(issues(withPayment({ amount: 100 }))).toEqual([]);
        });

        it('no puede ser mayor que el total', () => {
            expect(issues(withPayment({ amount: 100.01 }))).toEqual([
                'payment.amount',
            ]);
        });

        it('exige monto y método', () => {
            expect(issues(withPayment({ amount: NaN, method: null }))).toEqual([
                'payment.amount',
                'payment.method',
            ]);
        });
    });
});

describe('estado al crear (debe coincidir con OrderStatus::allowedOnCreate)', () => {
    const withDeposit = (statusId) =>
        order({
            order_status_id: statusId,
            payment: {
                ...emptyPayment,
                enabled: true,
                amount: 50,
                method: 'efectivo',
            },
        });
    const statusError = (values) =>
        orderSchema
            .safeParse(values)
            .error?.issues.find((i) => i.path.join('.') === 'order_status_id')
            ?.message;

    it('sin anticipo solo permite Pendiente de pago', () => {
        expect(allowedStatusIds(false)).toEqual([1]);
        expect(issues(order({ order_status_id: 1 }))).toEqual([]);
    });

    it.each([2, 3, 4, 5, 6])(
        'sin anticipo rechaza el estado %i',
        (statusId) => {
            expect(statusError(order({ order_status_id: statusId }))).toBe(
                STATUS_WITHOUT_DEPOSIT
            );
        }
    );

    it.each([2, 3, 4, 5])('con anticipo acepta el estado %i', (statusId) => {
        expect(issues(withDeposit(statusId))).toEqual([]);
    });

    it.each([1, 6])('con anticipo rechaza el estado %i', (statusId) => {
        expect(statusError(withDeposit(statusId))).toBe(STATUS_WITH_DEPOSIT);
    });
});

describe('cuota de entrega (debe coincidir con Order::deliveryFeeFor)', () => {
    it.each([
        ['con entrega, $499.99', 499.99, true, 25],
        ['con entrega, $500 exactos', 500, true, 0],
        ['con entrega, $1,200', 1200, true, 0],
        ['sin entrega, $100', 100, false, 0],
    ])('%s → $%s', (_, total, hasDelivery, fee) => {
        expect(deliveryFee(total, hasDelivery)).toBe(fee);
    });

    it('orderSummary suma la cuota al total', () => {
        const items = [item({ unit_price: 300 }), item({ unit_price: 195 })];
        expect(orderSummary(items, true)).toEqual({
            subtotal: 495,
            deliveryFee: 25,
            total: 520,
        });
        expect(orderSummary(items, false)).toEqual({
            subtotal: 495,
            deliveryFee: 0,
            total: 495,
        });
    });

    it('decide la cuota con los subtotales ya redondeados', () => {
        // 300 + 195.01 → 300 + 200 = 500: ya no paga cuota
        const items = [item({ unit_price: 300 }), item({ unit_price: 195.01 })];
        expect(orderSummary(items, true)).toEqual({
            subtotal: 500,
            deliveryFee: 0,
            total: 500,
        });
    });

    it('el anticipo puede cubrir la cuota, pero no pasarse del total', () => {
        const values = (amount) =>
            order({
                order_status_id: 2,
                items: [item({ unit_price: 100 })],
                payment: {
                    enabled: true,
                    amount,
                    method: 'efectivo',
                    reference: '',
                },
                delivery: {
                    enabled: true,
                    station: { id: 7 },
                    delivery_datetime: '2026-12-05T10:00',
                },
            });

        expect(issues(values(125))).toEqual([]);
        const error = orderSchema.safeParse(values(125.01)).error.issues;
        expect(error).toEqual([
            expect.objectContaining({
                path: ['payment', 'amount'],
                message:
                    'El anticipo no puede ser mayor que el total ($125.00).',
            }),
        ]);
    });
});

describe('entrega', () => {
    const station = { id: 7, name: 'Zócalo' };
    const withDelivery = (delivery) =>
        order({ delivery: { enabled: true, ...delivery } });

    it('se ignora si está desactivada', () => {
        expect(
            issues(order({ delivery: { ...emptyDelivery, station: null } }))
        ).toEqual([]);
    });

    it('exige estación y fecha y hora', () => {
        expect(
            issues(withDelivery({ station: null, delivery_datetime: '' }))
        ).toEqual(['delivery.station', 'delivery.delivery_datetime']);
    });

    it('no puede ser antes de la fecha de la cotización (el mismo día sí)', () => {
        const before = orderSchema.safeParse(
            withDelivery({ station, delivery_datetime: '2026-11-30T18:00' })
        );
        expect(before.error.issues).toEqual([
            expect.objectContaining({
                path: ['delivery', 'delivery_datetime'],
                message:
                    'La entrega no puede ser antes de la fecha de la cotización.',
            }),
        ]);

        expect(
            issues(
                withDelivery({ station, delivery_datetime: '2026-12-01T09:00' })
            )
        ).toEqual([]);
    });

    it('se valida aunque haya otros errores', () => {
        expect(
            issues({
                ...withDelivery({
                    station: null,
                    delivery_datetime: '2026-12-05T10:00',
                }),
                customer_id: null,
            })
        ).toEqual(expect.arrayContaining(['customer_id', 'delivery.station']));
    });
});

describe('toFormData', () => {
    it('envía la entrega solo si está activa, con fecha "YYYY-MM-DD HH:MM"', () => {
        const station = { id: 7, name: 'Zócalo' };
        const off = Object.fromEntries(
            toFormData(
                order({ delivery: { ...emptyDelivery, station } })
            ).entries()
        );
        expect(Object.keys(off).some((k) => k.startsWith('delivery'))).toBe(
            false
        );

        const on = Object.fromEntries(
            toFormData(
                order({
                    delivery: {
                        enabled: true,
                        station,
                        delivery_datetime: '2026-12-05T15:30',
                    },
                })
            ).entries()
        );
        expect(on['delivery[station_id]']).toBe('7');
        expect(on['delivery[delivery_datetime]']).toBe('2026-12-05 15:30');
    });

    it('no envía campos calculados y envía el anticipo solo si está activo', () => {
        const keys = (values) => [...toFormData(values).keys()];

        expect(keys(order())).toEqual([
            'customer_id',
            'order_date',
            'order_status_id',
            'items[0][product_id]',
            'items[0][quantity]',
            'items[0][unit_price]',
        ]);

        // Ancho y alto solo si el producto se cotiza por medidas
        const byArea = toFormData(
            order({
                items: [
                    item({ requires_dimensions: true, width: 60, height: 40 }),
                ],
            })
        );
        expect(byArea.get('items[0][width]')).toBe('60');
        expect(byArea.get('items[0][height]')).toBe('40');
        expect(byArea.has('items[0][requires_dimensions]')).toBe(false);

        const fd = toFormData(
            order({
                payment: {
                    enabled: true,
                    amount: 50,
                    method: 'transferencia',
                    reference: 'SPEI 1',
                },
            })
        );
        expect(fd.get('payment[amount]')).toBe('50');
        expect(fd.get('payment[method]')).toBe('transferencia');
        expect(fd.get('payment[reference]')).toBe('SPEI 1');
    });
});
