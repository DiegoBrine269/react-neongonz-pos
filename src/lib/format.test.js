import { describe, expect, it } from 'vitest';
import { matchesCustomer, normalizePhone } from './format';

const ana = {
    first_name: 'Ana',
    last_name: 'López',
    email: 'ana@x.com',
    phone: '55 1234-5678',
};

describe('matchesCustomer', () => {
    it('sin búsqueda coincide con todos', () => {
        expect(matchesCustomer('', ana)).toBe(true);
        expect(matchesCustomer('   ', ana)).toBe(true);
    });

    it.each(['ana', 'LOPEZ', 'ana lópez', 'lopez ana', 'ana@x', 'ana 5512'])(
        'encuentra por nombre, correo o combinación: "%s"',
        (q) => expect(matchesCustomer(q, ana)).toBe(true)
    );

    it.each(['5512345678', '1234', '55 1234', '(55) 1234-56', '+55 12'])(
        'encuentra por teléfono comparando solo dígitos: "%s"',
        (q) => expect(matchesCustomer(q, ana)).toBe(true)
    );

    it.each(['luis', 'ana 9999', '5599', 'ana luis'])(
        'no coincide: "%s"',
        (q) => expect(matchesCustomer(q, ana)).toBe(false)
    );

    it('tolera clientes sin teléfono ni correo', () => {
        const c = {
            first_name: 'Luis',
            last_name: 'Pérez',
            email: null,
            phone: null,
        };
        expect(matchesCustomer('perez', c)).toBe(true);
        expect(matchesCustomer('5512', c)).toBe(false);
    });
});

describe('normalizePhone', () => {
    it.each([
        ['5512345678', '5512345678'],
        ['55 1234-5678', '5512345678'],
        ['+52 55 1234 5678', '5512345678'],
        ['525512345678', '5512345678'],
        ['123', '123'],
        ['', ''],
        [null, ''],
    ])('"%s" → "%s"', (input, expected) =>
        expect(normalizePhone(input)).toBe(expected)
    );
});
