/*
 * Agregar o quitar partidas de una orden guardada. El backend recibe la lista
 * completa en `items` (PATCH /orders/{id}): las partidas con `id` se conservan,
 * las nuevas se crean y las que no vengan se eliminan. Recalcula subtotales,
 * total y cuota de entrega, y regenera el PDF.
 */

/** Partida guardada → como se reenvía para conservarla igual. */
export function savedItemPayload(item) {
    return {
        id: item.id,
        product_id: item.product_id,
        quantity: Number(item.quantity),
        width: Number(item.width),
        height: Number(item.height),
        unit_price: Number(item.unit_price),
        notes: item.notes ?? '',
    };
}

/** Partidas guardadas menos la de `itemId`. */
export function itemsWithout(items, itemId) {
    return items.filter((i) => i.id !== itemId).map(savedItemPayload);
}

const FIELDS = [
    'id',
    'product_id',
    'quantity',
    'width',
    'height',
    'unit_price',
];

/**
 * multipart para POST /orders/{id} con `_method=PATCH` (PHP no lee archivos en
 * PATCH). El archivo de arte va en `artwork_file` (File); el de las partidas
 * que no lo traen se conserva.
 */
export function itemsFormData(items) {
    const fd = new FormData();
    fd.append('_method', 'PATCH');
    items.forEach((item, i) => {
        const key = (field) => `items[${i}][${field}]`;
        FIELDS.forEach((field) => {
            const value = item[field];
            if (value != null && value !== '' && !Number.isNaN(value)) {
                fd.append(key(field), value);
            }
        });
        if (item.notes) fd.append(key('notes'), item.notes);
        if (item.artwork_file)
            fd.append(key('artwork_file'), item.artwork_file);
    });
    return fd;
}
