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
