import { z } from 'zod';
import { money } from '@/lib/format';
import { toCents } from './balance';

const optionalText = z
    .string()
    .trim()
    .max(255, 'Máximo 255 caracteres')
    .transform((v) => v || null);

/** Esquema de un pago; `maxAmount` es lo que se puede pagar como máximo. */
export function paymentSchema(maxAmount) {
    return z.object({
        amount: z
            .number({ error: 'Escribe el monto' })
            .refine((v) => v > 0, 'Debe ser mayor a 0')
            .refine(
                (v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6,
                'Máximo 2 decimales'
            )
            .refine(
                (v) => toCents(v) <= toCents(maxAmount),
                `El monto supera el saldo pendiente de ${money.format(maxAmount)}.`
            ),
        payment_date: z.string().min(1, 'Elige la fecha'),
        method: z.string({ error: 'Elige el método de pago' }),
        reference: optionalText,
        notes: optionalText,
    });
}
