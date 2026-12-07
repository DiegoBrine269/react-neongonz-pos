import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

/**
 * Símbolo de la unidad que se cotiza por medidas (Unit::SQUARE_METER_SYMBOL):
 * sus productos piden ancho y alto en la orden y se cobran por m². El backend
 * lo expone en cada producto como `requires_dimensions`.
 */
export const SQUARE_METER_SYMBOL = 'm²';

/** Igual que ProductRequest::PHOTO_MAX_KB y la regla `mimes` del backend. */
export const PHOTO_MAX_BYTES = 5 * 1024 * 1024;
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/** Valida tipo y tamaño antes de subir. Devuelve un mensaje o null. */
export function photoError(file) {
    if (!PHOTO_TYPES.includes(file.type)) {
        return 'Usa una imagen JPG, PNG o WebP.';
    }
    if (file.size > PHOTO_MAX_BYTES) {
        return 'La foto no puede pesar más de 5 MB.';
    }
    return null;
}

/**
 * Arma multipart/form-data para Laravel:
 * - null → '' (Laravel lo convierte de vuelta en null)
 * - booleanos → '1' / '0'
 * - `photo`: archivo nuevo; `removePhoto`: quitar la foto actual
 */
export function toProductFormData(values, { photo, removePhoto } = {}) {
    const fd = new FormData();
    Object.entries(values).forEach(([key, value]) => {
        if (typeof value === 'boolean') fd.append(key, value ? '1' : '0');
        else fd.append(key, value ?? '');
    });
    if (photo) fd.append('photo', photo);
    else if (removePhoto) fd.append('remove_photo', '1');
    return fd;
}

/**
 * Crea (sin id) o edita (con id) un producto, con su foto.
 * Al editar se usa POST + _method=PUT porque PHP no lee archivos en PUT.
 */
export function useSaveProduct() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({ id, values, photo, removePhoto }) => {
            const fd = toProductFormData(values, { photo, removePhoto });
            if (id) fd.append('_method', 'PUT');
            return api
                .post(id ? `/products/${id}` : '/products', fd)
                .then((res) => res.data);
        },
        onSuccess: () =>
            queryClient.invalidateQueries({ queryKey: ['products'] }),
    });
}
