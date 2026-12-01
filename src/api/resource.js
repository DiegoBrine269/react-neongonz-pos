import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

/**
 * Hooks de React Query para un recurso REST de Laravel (apiResource).
 * Todas las llaves empiezan con `key`, así que cualquier cambio invalida
 * la lista y los detalles de un solo golpe.
 */
export function createResource(key, path) {
    const data = (res) => res.data;

    function useInvalidate() {
        const queryClient = useQueryClient();
        return () => queryClient.invalidateQueries({ queryKey: [key] });
    }

    return {
        useList(params, options) {
            return useQuery({
                queryKey: params ? [key, params] : [key],
                queryFn: () => api.get(path, { params }).then(data),
                ...options,
            });
        },

        useOne(id) {
            return useQuery({
                queryKey: [key, 'detail', String(id)],
                queryFn: () => api.get(`${path}/${id}`).then(data),
                enabled: id != null,
            });
        },

        /** Crea (sin id) o reemplaza con PUT (con id). */
        useSave() {
            const invalidate = useInvalidate();
            return useMutation({
                mutationFn: ({ id, ...values }) =>
                    (id
                        ? api.put(`${path}/${id}`, values)
                        : api.post(path, values)
                    ).then(data),
                onSuccess: invalidate,
            });
        },

        /** Cambia solo algunos campos (PATCH). */
        usePatch() {
            const invalidate = useInvalidate();
            return useMutation({
                mutationFn: ({ id, ...values }) =>
                    api.patch(`${path}/${id}`, values).then(data),
                onSuccess: invalidate,
            });
        },

        useDelete() {
            const invalidate = useInvalidate();
            return useMutation({
                mutationFn: (id) => api.delete(`${path}/${id}`),
                onSuccess: invalidate,
            });
        },
    };
}

export const customersApi = createResource('customers', '/customers');
export const productsApi = createResource('products', '/products');
export const categoriesApi = createResource(
    'product-categories',
    '/product-categories'
);
export const unitsApi = createResource('units', '/units');
