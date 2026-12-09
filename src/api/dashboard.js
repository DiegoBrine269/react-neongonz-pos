import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { todayYmd } from '@/lib/format';

/**
 * Datos del inicio (GET /dashboard). Se manda la fecha local como "hoy" porque
 * el servidor corre en UTC. Se recarga cada minuto mientras está abierto.
 */
export function useDashboard() {
    const date = todayYmd();
    return useQuery({
        queryKey: ['dashboard', date],
        queryFn: () =>
            api.get('/dashboard', { params: { date } }).then((res) => res.data),
        refetchInterval: 60 * 1000,
    });
}
