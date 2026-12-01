import { describe, expect, it } from 'vitest';
import { paymentSchema } from './paymentSchema';

const valid = {
    amount: 300,
    payment_date: '2026-12-01',
    method: 'efectivo',
    reference: '',
    notes: '  ',
};

const errorsOf = (schema, values) =>
    schema
        .safeParse(values)
        .error?.issues.map((i) => `${i.path.join('.')}: ${i.message}`) ?? [];

describe('paymentSchema', () => {
    it('acepta un pago válido y convierte textos vacíos en null', () => {
        const result = paymentSchema(500).parse(valid);
        expect(result).toEqual({ ...valid, reference: null, notes: null });
    });

    it('permite pagar exactamente el saldo', () => {
        expect(paymentSchema(300).safeParse(valid).success).toBe(true);
    });

    it('no permite pagar más que el saldo', () => {
        expect(errorsOf(paymentSchema(299.99), valid)).toEqual([
            'amount: El monto supera el saldo pendiente de $299.99.',
        ]);
    });

    it('valida monto, decimales, fecha y método', () => {
        expect(errorsOf(paymentSchema(500), { ...valid, amount: 0 })).toContain(
            'amount: Debe ser mayor a 0'
        );
        expect(
            errorsOf(paymentSchema(500), { ...valid, amount: 1.555 })
        ).toContain('amount: Máximo 2 decimales');
        expect(
            errorsOf(paymentSchema(500), { ...valid, amount: NaN })
        ).toContain('amount: Escribe el monto');
        expect(
            errorsOf(paymentSchema(500), {
                ...valid,
                payment_date: '',
                method: undefined,
            })
        ).toEqual([
            'payment_date: Elige la fecha',
            'method: Elige el método de pago',
        ]);
    });
});
