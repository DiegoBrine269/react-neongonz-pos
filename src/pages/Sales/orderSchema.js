import { z } from 'zod';

// IDs fijos del catálogo order_statuses (igual que App\Models\OrderStatus).
export const ORDER_STATUS = {
    PENDING_PAYMENT: 1, // Pendiente de pago
    CONFIRMING_DESIGN: 2, // Por confirmar diseño
    IN_PROGRESS: 3, // En proceso
    READY_FOR_DELIVERY: 4, // Lista para entrega
    FINISHED: 5, // Finalizada
    CANCELLED: 6, // Cancelada
};

/**
 * Estados que se pueden elegir al crear una orden (OrderStatus::allowedOnCreate):
 * sin anticipo solo "Pendiente de pago"; con anticipo, del 2 al 5.
 */
export function allowedStatusIds(withDeposit) {
    return withDeposit
        ? [
              ORDER_STATUS.CONFIRMING_DESIGN,
              ORDER_STATUS.IN_PROGRESS,
              ORDER_STATUS.READY_FOR_DELIVERY,
              ORDER_STATUS.FINISHED,
          ]
        : [ORDER_STATUS.PENDING_PAYMENT];
}

// Mismos mensajes que StoreOrderRequest
export const STATUS_WITHOUT_DEPOSIT =
    'Sin anticipo, la orden se crea como Pendiente de pago.';
export const STATUS_WITH_DEPOSIT =
    'Con anticipo, el estado debe ser Por confirmar diseño, En proceso, Lista para entrega o Finalizada.';

// Igual que la regla `decimal:0,2` del backend (las columnas son decimal(10,2)).
const hasTwoDecimals = (v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6;
const requiredNumber = z
    .number({ error: 'Escribe un número' })
    .refine(hasTwoDecimals, 'Máximo 2 decimales');

/** Mismo mensaje que StoreOrderRequest::validateDimensions. */
export const dimensionRequired = (label) =>
    `Escribe el ${label}: este producto se cotiza por medidas.`;

// Campos de la tabla order_items. `requires_dimensions` se copia del producto
// al elegirlo: si es true, ancho y alto (cm) son obligatorios y se cobra por m²;
// si no, se ignoran.
export const orderItemSchema = z
    .object({
        product_id: z.number({ error: 'Elige un producto' }),
        requires_dimensions: z.boolean().optional(),
        quantity: requiredNumber.refine((v) => v > 0, 'Debe ser mayor a 0'),
        width: z.any(), // número, NaN o '' (input vacío)
        height: z.any(),
        unit_price: requiredNumber.refine(
            (v) => v >= 0,
            'No puede ser negativo'
        ),
        notes: z.string().max(255, 'Máximo 255 caracteres').optional(),
        artwork_file: z.any().optional(), // FileList del input
    })
    .superRefine((item, ctx) => {
        if (!item.requires_dimensions) return;
        for (const [field, label] of [
            ['width', 'ancho'],
            ['height', 'alto'],
        ]) {
            const v = item[field];
            const message =
                typeof v !== 'number' || Number.isNaN(v) || v <= 0
                    ? dimensionRequired(label)
                    : !hasTwoDecimals(v)
                      ? 'Máximo 2 decimales'
                      : null;
            if (message)
                ctx.addIssue({ code: 'custom', path: [field], message });
        }
    });

// Campos de la tabla orders
// Anticipo opcional (tabla payments). Solo se valida si `enabled`.
const paymentSchema = z
    .object({
        enabled: z.boolean(),
        amount: z.any(), // número, NaN o '' (input vacío)
        method: z.string().nullable(),
        reference: z.string().trim().max(255, 'Máximo 255 caracteres'),
    })
    .superRefine((p, ctx) => {
        if (!p.enabled) return;
        const issue = (path, message) =>
            ctx.addIssue({ code: 'custom', path: [path], message });

        if (typeof p.amount !== 'number' || Number.isNaN(p.amount)) {
            issue('amount', 'Escribe el monto');
        } else if (p.amount <= 0) {
            issue('amount', 'Debe ser mayor a 0');
        } else if (!hasTwoDecimals(p.amount)) {
            issue('amount', 'Máximo 2 decimales');
        }
        if (!p.method) issue('method', 'Elige el método de pago');
    });

export const emptyPayment = {
    enabled: false,
    amount: '',
    method: null,
    reference: '',
};

/*
 * Entrega opcional (tabla deliveries). `station` es el objeto de la estación
 * (para mostrarla en el buscador) y `delivery_datetime` el valor de un
 * <input type="datetime-local"> ("2026-12-05T15:30").
 */
export const emptyDelivery = {
    enabled: false,
    station: null,
    delivery_datetime: '',
};

const DELIVERY_BEFORE_ORDER =
    'La entrega no puede ser antes de la fecha de la cotización.';

/** true si la entrega ("2026-12-05T15:30") cae antes de la fecha de la cotización. */
const isBeforeOrder = (datetime, orderDate) =>
    !!datetime && !!orderDate && datetime.slice(0, 10) < orderDate;

/**
 * Valida estación y fecha y hora de una entrega (mismos mensajes que
 * StoreOrderRequest). Con `orderDate`, también que no sea antes de esa fecha.
 */
export function validateDelivery(delivery, ctx, orderDate) {
    const issue = (field, message) =>
        ctx.addIssue({ code: 'custom', path: [field], message });

    if (!delivery.station) issue('station', 'Elige la estación de entrega.');
    if (!delivery.delivery_datetime) {
        issue('delivery_datetime', 'Elige la fecha y hora de entrega.');
    } else if (isBeforeOrder(delivery.delivery_datetime, orderDate)) {
        issue('delivery_datetime', DELIVERY_BEFORE_ORDER);
    }
}

/** Lo que espera el backend: { station_id, delivery_datetime: "YYYY-MM-DD HH:MM" } */
export function deliveryPayload(delivery) {
    return {
        station_id: delivery.station.id,
        delivery_datetime: delivery.delivery_datetime.replace('T', ' '),
    };
}

/** "2026-12-05 15:30" (backend) → "2026-12-05T15:30" (datetime-local) */
export function toDatetimeLocal(value) {
    return value ? String(value).slice(0, 16).replace(' ', 'T') : '';
}

// Los obligatorios se validan aquí (y no en el objeto de la cotización) para
// que se marquen aunque haya errores en otros campos, igual que el anticipo.
const deliverySchema = z
    .object({
        enabled: z.boolean(),
        station: z.any(),
        delivery_datetime: z.string(),
    })
    .superRefine((delivery, ctx) => {
        if (delivery.enabled) validateDelivery(delivery, ctx);
    });

export const orderSchema = z
    .object({
        customer_id: z.number({ error: 'Elige un cliente' }),
        order_date: z.string().min(1, 'Elige la fecha'),
        order_status_id: z.number({ error: 'Elige un estado' }),
        items: z.array(orderItemSchema).min(1, 'Agrega al menos un producto'),
        payment: paymentSchema,
        delivery: deliverySchema,
    })
    .superRefine(validateAmounts)
    // El estado depende de si hay anticipo
    .superRefine(({ order_status_id, payment }, ctx) => {
        if (order_status_id == null) return; // ya lo marca "Elige un estado"
        const withDeposit = !!payment?.enabled;
        if (!allowedStatusIds(withDeposit).includes(order_status_id)) {
            ctx.addIssue({
                code: 'custom',
                path: ['order_status_id'],
                message: withDeposit
                    ? STATUS_WITH_DEPOSIT
                    : STATUS_WITHOUT_DEPOSIT,
            });
        }
    })
    // Necesita order_date, así que va en el objeto completo
    .superRefine((values, ctx) => {
        const { enabled, delivery_datetime } = values.delivery;
        if (enabled && isBeforeOrder(delivery_datetime, values.order_date)) {
            ctx.addIssue({
                code: 'custom',
                path: ['delivery', 'delivery_datetime'],
                message: DELIVERY_BEFORE_ORDER,
            });
        }
    });

// Máximo de una columna decimal(10,2), igual que StoreOrderRequest::MAX_MONEY.
export const MAX_MONEY = 99999999.99;
const MAX_CENTS = 9_999_999_999n;

/**
 * El subtotal de cada partida y el total deben caber en decimal(10,2).
 * Mismos mensajes y llaves que StoreOrderRequest::validateAmounts().
 */
function validateAmounts(values, ctx) {
    let total = 0n;
    let itemExceeded = false;
    values.items.forEach((item, i) => {
        const cents = itemSubtotalCents(item);
        total += cents;
        if (cents > MAX_CENTS) {
            itemExceeded = true;
            ctx.addIssue({
                code: 'custom',
                path: ['items', i, 'subtotal'],
                message: `El subtotal (${money.format(Number(cents) / 100)}) supera el máximo de ${money.format(MAX_MONEY)}. Revisa medidas, cantidad o precio.`,
            });
        }
    });
    // Si una partida ya se pasó, ese error basta.
    if (itemExceeded) return;
    if (total > MAX_CENTS) {
        ctx.addIssue({
            code: 'custom',
            path: ['total'],
            message: `El total (${money.format(Number(total) / 100)}) supera el máximo de ${money.format(MAX_MONEY)}. Divide la cotización en varias.`,
        });
        return;
    }

    // El anticipo no puede ser mayor que el total con la cuota de entrega
    // (igual que StoreOrderRequest).
    const grandTotal =
        total + deliveryFeeCents(total, values.delivery?.enabled);
    const amount = values.payment?.amount;
    if (values.payment?.enabled && typeof amount === 'number' && amount > 0) {
        if (BigInt(Math.round(amount * 100)) > grandTotal) {
            ctx.addIssue({
                code: 'custom',
                path: ['payment', 'amount'],
                message: `El anticipo no puede ser mayor que el total (${money.format(Number(grandTotal) / 100)}).`,
            });
        }
    }
}

/*
 * Cuota de entrega, igual que Order::deliveryFeeFor(): $25 si la cotización
 * tiene entrega y sus productos suman menos de $500 ($500 exactos no pagan).
 */
export const DELIVERY_FEE = 25;
export const DELIVERY_FEE_BELOW = 500;

function deliveryFeeCents(itemsCents, hasDelivery) {
    return hasDelivery && itemsCents < BigInt(DELIVERY_FEE_BELOW * 100)
        ? BigInt(DELIVERY_FEE * 100)
        : 0n;
}

/** Cuota de entrega según la suma de los productos (en pesos). */
export function deliveryFee(itemsTotal, hasDelivery) {
    return (
        Number(
            deliveryFeeCents(BigInt(Math.round(itemsTotal * 100)), hasDelivery)
        ) / 100
    );
}

export const emptyItem = {
    product_id: null,
    requires_dimensions: false,
    quantity: 1,
    width: 0,
    height: 0,
    unit_price: 0,
    notes: '',
    artwork_file: undefined,
};

export function today() {
    return new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD en hora local
}

/*
 * Subtotal de una partida (solo para mostrarlo mientras se captura; el backend
 * lo recalcula y ese es el que se guarda). Debe coincidir con
 * OrderItem::calculateSubtotal():
 *
 *   - Si el producto se cotiza por medidas (`requires_dimensions`) y hay ancho
 *     y alto mayores a 0 (en cm): (ancho/100) × (alto/100) × cantidad × precio
 *   - Si no: cantidad × precio
 *
 * El resultado se redondea a centavos (mitad hacia arriba) y luego hacia arriba
 * al múltiplo de $5 (PRICE_STEP, igual que OrderItem::roundUpToStep):
 * 149.99 → 150, 151 → 155, 10 → 10.
 *
 * Se calcula con BigInt en centésimas para que sea exacto: en flotante
 * 1.5 × 99.99 = 149.98499… y el producto de cuatro valores se sale del rango
 * de enteros exactos de Number.
 */
const hundredths = (v) => BigInt(Math.round((Number(v) || 0) * 100));

/** true si la partida tiene ancho y alto (las guardadas sin medidas tienen 0). */
export function hasDimensions(item) {
    return Number(item?.width) > 0 && Number(item?.height) > 0;
}

/** true si la partida que se captura se cobra por m². */
export function chargedByArea(item) {
    return !!item?.requires_dimensions && hasDimensions(item);
}

/** Área en m² de una partida que se cobra por m², o null. */
export function itemArea(item) {
    if (!chargedByArea(item)) return null;
    return (Number(item.width) / 100) * (Number(item.height) / 100);
}

/** Múltiplo al que se redondea hacia arriba el subtotal (OrderItem::PRICE_STEP). */
export const PRICE_STEP = 5;
const STEP_CENTS = BigInt(PRICE_STEP * 100);

/** Centavos redondeados hacia arriba al múltiplo de PRICE_STEP. */
const roundUpToStepCents = (cents) =>
    ((cents + STEP_CENTS - 1n) / STEP_CENTS) * STEP_CENTS;

/** Redondea un monto (en pesos) hacia arriba al múltiplo de $5: 151 → 155. */
export function roundUpToStep(amount) {
    return Number(roundUpToStepCents(hundredths(amount))) / 100;
}

function itemSubtotalCents(item) {
    return roundUpToStepCents(exactSubtotalCents(item));
}

/** Subtotal sin el redondeo a múltiplo de 5 (solo a centavos). */
function exactSubtotalCents(item) {
    const amount = hundredths(item?.quantity) * hundredths(item?.unit_price); // ×10⁻⁴ pesos

    if (!chargedByArea(item)) {
        return (amount + 50n) / 100n; // → centavos, mitad hacia arriba
    }

    // × ancho × alto en centésimas de cm → ×10⁻⁸ pesos·cm²; ÷10⁴ para m² → ×10⁻¹² pesos
    const scaled = amount * hundredths(item.width) * hundredths(item.height);
    return (scaled + 5_000_000_000n) / 10_000_000_000n; // → centavos, mitad hacia arriba
}

export function itemSubtotal(item) {
    return Number(itemSubtotalCents(item)) / 100;
}

/** Subtotal antes de redondear al múltiplo de $5 (para mostrar el cálculo). */
export function itemExactSubtotal(item) {
    return Number(exactSubtotalCents(item)) / 100;
}

/** Suma de los productos (sin la cuota de entrega). */
export function orderTotal(items) {
    return Number(itemsTotalCents(items)) / 100;
}

function itemsTotalCents(items) {
    return (items ?? []).reduce(
        (sum, item) => sum + itemSubtotalCents(item),
        0n
    );
}

/** { subtotal, deliveryFee, total } de lo que se está capturando, en pesos. */
export function orderSummary(items, hasDelivery) {
    const subtotal = itemsTotalCents(items);
    const fee = deliveryFeeCents(subtotal, hasDelivery);
    return {
        subtotal: Number(subtotal) / 100,
        deliveryFee: Number(fee) / 100,
        total: Number(subtotal + fee) / 100,
    };
}

export const money = new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
});

/** "Los pedidos de menos de $500.00 pagan $25.00 de cuota de entrega." */
export const DELIVERY_FEE_NOTE = `Los pedidos de menos de ${money.format(DELIVERY_FEE_BELOW)} pagan ${money.format(DELIVERY_FEE)} de cuota de entrega.`;

// Arma multipart/form-data para poder enviar el archivo de arte de cada item.
// No se envían total, subtotal ni unit_cost: los calcula el backend.
export function toFormData(values) {
    const fd = new FormData();

    fd.append('customer_id', values.customer_id);
    fd.append('order_date', values.order_date);
    fd.append('order_status_id', values.order_status_id);

    values.items.forEach((item, i) => {
        const key = (field) => `items[${i}][${field}]`;
        fd.append(key('product_id'), item.product_id);
        fd.append(key('quantity'), item.quantity);
        // Solo si el producto se cotiza por medidas; si no, el backend guarda 0
        if (item.requires_dimensions) {
            fd.append(key('width'), item.width);
            fd.append(key('height'), item.height);
        }
        fd.append(key('unit_price'), item.unit_price);
        if (item.notes) fd.append(key('notes'), item.notes);
        const file = item.artwork_file?.[0];
        if (file) fd.append(key('artwork_file'), file);
    });

    // Anticipo: sin fecha, el backend usa la de la cotización.
    const payment = values.payment;
    if (payment?.enabled) {
        fd.append('payment[amount]', payment.amount);
        fd.append('payment[method]', payment.method);
        if (payment.reference)
            fd.append('payment[reference]', payment.reference);
    }

    if (values.delivery?.enabled) {
        const delivery = deliveryPayload(values.delivery);
        fd.append('delivery[station_id]', delivery.station_id);
        fd.append('delivery[delivery_datetime]', delivery.delivery_datetime);
    }

    return fd;
}
