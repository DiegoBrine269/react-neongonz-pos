/**
 * Nombre de archivo de un header Content-Disposition, p. ej.
 * `attachment; filename=cotizacion-12.pdf` o `filename*=UTF-8''cotizaci%C3%B3n.pdf`.
 * Devuelve null si no trae nombre.
 */
export function filenameFromDisposition(header) {
    if (!header) return null;
    const encoded = header.match(/filename\*\s*=\s*[^']*''([^;]+)/i);
    if (encoded) {
        try {
            return decodeURIComponent(encoded[1].trim().replace(/^"|"$/g, ''));
        } catch {
            // Si viene mal codificado, se usa `filename=`
        }
    }
    const plain = header.match(/filename\s*=\s*("([^"]*)"|[^;]+)/i);
    const name = plain && (plain[2] ?? plain[1]).trim();
    return name || null;
}

/** Descarga un Blob como archivo (p. ej. un PDF pedido con responseType: 'blob'). */
export function saveBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    // Se libera después de que el navegador empezó la descarga
    setTimeout(() => URL.revokeObjectURL(url), 0);
}
