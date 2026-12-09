import { describe, expect, it } from 'vitest';
import { axisMoney, change, niceTicks, shortDate } from './dashboardFormat';

describe('dashboardFormat', () => {
    it.each([
        [0, [0]],
        [950, [0, 500, 1000]],
        [1000, [0, 500, 1000]],
        [1234, [0, 500, 1000, 1500]],
        [60, [0, 20, 40, 60]],
        [25000, [0, 10000, 20000, 30000]],
    ])('niceTicks(%s) → %j', (max, ticks) => {
        expect(niceTicks(max)).toEqual(ticks);
    });

    it('axisMoney: completo bajo 10,000 y compacto arriba', () => {
        expect(axisMoney(2500)).toBe('$2,500');
        expect(axisMoney(12500)).toBe('$12.5 k');
    });

    it('shortDate no se desfasa por zona horaria', () => {
        expect(shortDate('2026-12-01')).toBe('mar 1 de dic');
    });

    it('change: proporción o null si antes era 0', () => {
        expect(change('1250.00', '1000.00')).toBe(0.25);
        expect(change(0, 4)).toBe(-1);
        expect(change(5, 0)).toBeNull();
    });
});
