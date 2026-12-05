import { describe, expect, it } from 'vitest';
import { filenameFromDisposition } from './download';

describe('filenameFromDisposition', () => {
    it('lee filename sin comillas (como lo manda Laravel)', () => {
        expect(
            filenameFromDisposition('attachment; filename=cotizacion-12.pdf')
        ).toBe('cotizacion-12.pdf');
    });

    it('lee filename entre comillas', () => {
        expect(
            filenameFromDisposition('attachment; filename="mi archivo.pdf"')
        ).toBe('mi archivo.pdf');
    });

    it('prefiere filename* codificado en UTF-8', () => {
        expect(
            filenameFromDisposition(
                "attachment; filename=cotizacion.pdf; filename*=utf-8''cotizaci%C3%B3n.pdf"
            )
        ).toBe('cotización.pdf');
    });

    it('devuelve null sin header o sin nombre', () => {
        expect(filenameFromDisposition(undefined)).toBeNull();
        expect(filenameFromDisposition('attachment')).toBeNull();
    });
});
