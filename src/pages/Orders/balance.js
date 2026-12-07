/** Centavos enteros para comparar montos sin errores de flotante. */
export const toCents = (value) => Math.round((Number(value) || 0) * 100);

/** Pagado y saldo de una cotización (con `total` y `paid` del backend). */
export function orderBalance(order) {
    const total = toCents(order?.total);
    const paid = toCents(order?.paid);
    const balance = Math.max(total - paid, 0);

    return {
        total: total / 100,
        paid: paid / 100,
        balance: balance / 100,
        isPaid: total > 0 && balance === 0,
        progress: total > 0 ? Math.min(paid / total, 1) : 0,
    };
}

/** Mensaje si la orden ya tiene pagos (igual que el 409 del backend). */
export const HAS_PAYMENTS_MESSAGE =
    'Esta orden tiene pagos y no se puede eliminar. Elimina sus pagos primero o cámbiala a “Cancelada”.';

/** true si la orden se puede eliminar (sin pagos registrados). */
export const canDeleteOrder = (order) => toCents(order?.paid) === 0;
