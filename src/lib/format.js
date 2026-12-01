export const money = new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
});

export const percent = new Intl.NumberFormat('es-MX', {
    style: 'percent',
    maximumFractionDigits: 1,
});

/** Formatea un precio que puede venir como string ("150.00") o null. */
export function formatMoney(value) {
    return value == null || value === '' ? '—' : money.format(Number(value));
}

/** Margen sobre el precio de venta: (precio − costo) / precio. */
export function margin(price, cost) {
    const p = Number(price);
    const c = Number(cost);
    if (price == null || cost == null || !p) return null;
    return (p - c) / p;
}

const normalize = (s) =>
    String(s ?? '')
        .normalize('NFD')
        .replace(/\p{Diacritic}/gu, '')
        .toLowerCase();

/** true si `query` aparece en alguno de los campos (sin importar acentos ni mayúsculas). */
export function matches(query, ...fields) {
    const q = normalize(query).trim();
    if (!q) return true;
    return fields.some((f) => normalize(f).includes(q));
}

export const customerName = (c) => (c ? `${c.first_name} ${c.last_name}` : '');

const dateFormat = new Intl.DateTimeFormat('es-MX', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
});

/** "2026-12-01" → "1 dic 2026" (sin desfase de zona horaria). */
export function formatDate(ymd) {
    if (!ymd) return '—';
    const [y, m, d] = String(ymd).slice(0, 10).split('-').map(Number);
    return dateFormat.format(new Date(y, m - 1, d));
}

/** Fecha local de hoy en formato YYYY-MM-DD. */
export function todayYmd() {
    return new Date().toLocaleDateString('en-CA');
}

/** "2026-12-05 15:30" → "5 dic 2026, 15:30 h" (hora tal como se capturó). */
export function formatDateTime(value) {
    if (!value) return '—';
    const time = String(value).slice(11, 16);
    return time ? `${formatDate(value)}, ${time} h` : formatDate(value);
}
