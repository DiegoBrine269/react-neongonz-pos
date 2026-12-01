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

// Si el servidor responde 401, la sesión ya no es válida
api.interceptors.response.use(
    (res) => res,
    (error) => {
        if (error.response?.status === 401) {
            useAuthStore.getState().clearSession();
        }
        return Promise.reject(error);
    }
);
