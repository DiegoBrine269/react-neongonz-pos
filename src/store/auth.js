import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export const useAuthStore = create(
    persist(
        (set) => ({
            user: null,
            token: null,
            setSession: ({ user, token }) => set({ user, token }),
            clearSession: () => set({ user: null, token: null }),
        }),
        { name: 'auth' } // clave en localStorage
    )
);

// Selector derivado: úsalo en vez de guardar un booleano aparte
export const useIsAuthenticated = () => useAuthStore((s) => !!s.token);
