import axios from 'axios';
import { useAuthStore } from '@/store/auth';

export const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL, // ej. http://localhost:8000/api
    headers: { Accept: 'application/json' },
});

// Agrega el token a cada petición
api.interceptors.request.use((config) => {
    const token = useAuthStore.getState().token;
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
});

// La sesión ya no es válida si el servidor responde 401, o 403 porque la cuenta
// no está autorizada (users.is_active; middleware `active` del backend)
api.interceptors.response.use(
    (res) => res,
    (error) => {
        const { status, data } = error.response ?? {};
        if (
            status === 401 ||
            (status === 403 && data?.code === 'inactive_user')
        ) {
            useAuthStore.getState().clearSession();
        }
        return Promise.reject(error);
    }
);
