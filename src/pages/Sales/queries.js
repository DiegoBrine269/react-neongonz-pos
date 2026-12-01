import { useMutation, useQueryClient } from '@tanstack/react-query';
import { customersApi, productsApi, unitsApi } from '@/api/resource';
import { api } from '@/lib/api';

// Misma caché que el resto de la app: si das de alta un cliente o producto,
// aparece aquí sin recargar.
export const useCustomers = () => customersApi.useList();
export const useProducts = () => productsApi.useList();
export const useUnits = () => unitsApi.useList();
export { useOrderStatuses, usePaymentMethods } from '@/api/orders';

export function useCreateOrder() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (formData) =>
            api.post('/orders', formData).then((res) => res.data),
        onSuccess: () =>
            queryClient.invalidateQueries({ queryKey: ['orders'] }),
    });
}
