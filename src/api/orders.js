import {
    keepPreviousData,
    useMutation,
    useQuery,
    useQueryClient,
} from '@tanstack/react-query';
import { api } from '@/lib/api';
import { filenameFromDisposition, saveBlob } from '@/lib/download';
import { itemsFormData } from '@/pages/Orders/orderItems';
import { createResource } from './resource';

export const ordersApi = createResource('orders', '/orders');

const data = (res) => res.data;

/** Lista paginada de cotizaciones (respuesta de paginate() de Laravel). */
export function useOrdersPage(params) {
    return useQuery({
        queryKey: ['orders', 'page', params],
        queryFn: () => api.get('/orders', { params }).then(data),
        placeholderData: keepPreviousData, // no parpadea al cambiar de página
    });
}

export function useOrderStatuses() {
    return useQuery({
        queryKey: ['order-statuses'],
        queryFn: () => api.get('/order-statuses').then(data),
        staleTime: Infinity,
    });
}

/** [{ value: 'efectivo', label: 'Efectivo' }, …] — de Payment::METHODS */
export function usePaymentMethods() {
    return useQuery({
        queryKey: ['payment-methods'],
        queryFn: () => api.get('/payment-methods').then(data),
        staleTime: Infinity,
    });
}

/**
 * Crea (con orderId) o edita (con id) un pago. Al terminar se recargan las
 * cotizaciones, porque cambian lo pagado y el saldo.
 */
export function useSavePayment() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({ id, orderId, ...values }) =>
            (id
                ? api.put(`/payments/${id}`, values)
                : api.post(`/orders/${orderId}/payments`, values)
            ).then(data),
        onSuccess: () =>
            queryClient.invalidateQueries({ queryKey: ['orders'] }),
    });
}

export function useDeletePayment() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (id) => api.delete(`/payments/${id}`),
        onSuccess: () =>
            queryClient.invalidateQueries({ queryKey: ['orders'] }),
    });
}

/**
 * Reemplaza las partidas de una orden (agregar o quitar productos). `items` es
 * la lista completa; ver pages/Orders/orderItems.js.
 */
export function useSaveOrderItems() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({ orderId, items }) =>
            api.post(`/orders/${orderId}`, itemsFormData(items)).then(data),
        onSuccess: () =>
            queryClient.invalidateQueries({ queryKey: ['orders'] }),
    });
}

/**
 * Descarga el PDF de la cotización (GET /orders/{id}/invoice). Se pide con el
 * token como blob porque el archivo vive en el disco privado. El nombre sale
 * del header Content-Disposition (expuesto en config/cors.php del backend).
 */
export async function downloadInvoice(id) {
    const res = await api.get(`/orders/${id}/invoice`, {
        responseType: 'blob',
    });
    const filename =
        filenameFromDisposition(res.headers?.['content-disposition']) ??
        `cotizacion-${id}.pdf`;
    saveBlob(res.data, filename);
}

export function useDownloadInvoice() {
    return useMutation({ mutationFn: downloadInvoice });
}

/**
 * Elimina una orden (el backend responde 409 si tiene pagos). Recarga todo lo
 * de órdenes menos el detalle de la eliminada: volver a pedirlo daría 404
 * mientras se sale de esa página (su caché se descarta al dejar de usarse).
 */
export function useDeleteOrder() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (id) => api.delete(`/orders/${id}`),
        onSuccess: (_, id) =>
            queryClient.invalidateQueries({
                queryKey: ['orders'],
                predicate: ({ queryKey: [, kind, key] }) =>
                    !(kind === 'detail' && key === String(id)),
            }),
    });
}
