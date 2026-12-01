import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

/**
 * Estaciones de transporte (GET /stations). Son cientos, así que se buscan
 * en el servidor: el backend devuelve como máximo 30 por búsqueda.
 */
export function useStations(search = '', { enabled = true } = {}) {
    return useQuery({
        queryKey: ['stations', search],
        queryFn: () =>
            api
                .get('/stations', { params: search ? { search } : {} })
                .then((res) => res.data),
        placeholderData: keepPreviousData, // no parpadea mientras se escribe
        staleTime: 5 * 60 * 1000,
        enabled,
    });
}
