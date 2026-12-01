/** Mensaje legible de un error de axios. */
export function errorMessage(error, fallback = 'Ocurrió un error inesperado.') {
    return error?.response?.data?.message || fallback;
}

/**
 * Pasa los errores 422 de Laravel a react-hook-form. Las llaves de Laravel
 * ("items.0.product_id") coinciden con los nombres de los campos.
 * Devuelve true si eran errores de validación.
 */
export function applyServerErrors(error, setError) {
    const errors =
        error?.response?.status === 422 && error.response.data?.errors;
    if (!errors) return false;

    Object.entries(errors).forEach(([field, messages]) =>
        setError(field, { type: 'server', message: messages[0] })
    );
    return true;
}
