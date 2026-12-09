/** Formatos y cálculos del inicio. */

const wholeMoney = new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    maximumFractionDigits: 0,
});

const thousands = new Intl.NumberFormat('es-MX', {
    maximumFractionDigits: 1,
});

/** Etiqueta del eje: completa bajo 10,000 ("$2,500"), compacta arriba ("$12.5 k"). */
export function axisMoney(value) {
    return value >= 10000
        ? `$${thousands.format(value / 1000)} k`
        : wholeMoney.format(value);
}

/**
 * Marcas "redondas" del eje de 0 a un poco más que `max` (3 o 4 tramos):
 * 0 → [0]; 950 → [0, 500, 1000]; 1234 → [0, 500, 1000, 1500].
 */
export function niceTicks(max) {
    if (!(max > 0)) return [0];
    const rough = max / 3;
    const magnitude = 10 ** Math.floor(Math.log10(rough));
    const norm = rough / magnitude;
    const step =
        (norm <= 1
            ? 1
            : norm <= 2
              ? 2
              : norm <= 2.5
                ? 2.5
                : norm <= 5
                  ? 5
                  : 10) * magnitude;
    const ticks = [];
    for (let t = 0; t < max + step; t += step) {
        ticks.push(Math.round(t * 100) / 100);
        if (t >= max) break;
    }
    return ticks;
}

const shortDateFormat = new Intl.DateTimeFormat('es-MX', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
});

/** "2026-12-09" → "mié 9 de dic" (sin desfase de zona horaria). */
export function shortDate(ymd) {
    const [y, m, d] = String(ymd).slice(0, 10).split('-').map(Number);
    return shortDateFormat.format(new Date(y, m - 1, d));
}

/**
 * Cambio de `current` respecto a `previous`, en proporción (0.25 = +25 %).
 * null si no hay contra qué comparar (antes era 0).
 */
export function change(current, previous) {
    const c = Number(current) || 0;
    const p = Number(previous) || 0;
    if (p === 0) return null;
    return (c - p) / p;
}
