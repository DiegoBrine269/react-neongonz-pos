import { describe, expect, it } from 'vitest';
import { orderBalance, toCents } from './balance';

describe('orderBalance', () => {
    it('calcula pagado, saldo y avance', () => {
        expect(orderBalance({ total: '1000.00', paid: '400.00' })).toEqual({
            total: 1000,
            paid: 400,
            balance: 600,
            isPaid: false,
            progress: 0.4,
        });
    });

    it('trata `paid` null (sin pagos) como 0', () => {
        const b = orderBalance({ total: '720.00', paid: null });
        expect(b.paid).toBe(0);
        expect(b.balance).toBe(720);
        expect(b.isPaid).toBe(false);
    });

    it('marca como pagada cuando el saldo es 0', () => {
        const b = orderBalance({ total: '0.30', paid: '0.30' });
        expect(b.isPaid).toBe(true);
        expect(b.balance).toBe(0);
        expect(b.progress).toBe(1);
    });

    it('no da saldos negativos ni avance mayor a 100%', () => {
        const b = orderBalance({ total: '100.00', paid: '150.00' });
        expect(b.balance).toBe(0);
        expect(b.progress).toBe(1);
    });

    it('evita errores de flotante (0.1 + 0.2)', () => {
        expect(orderBalance({ total: 0.3, paid: 0.1 + 0.2 }).isPaid).toBe(true);
        expect(toCents(0.1 + 0.2)).toBe(30);
    });
});
