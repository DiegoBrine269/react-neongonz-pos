// src/components/auth/RouteGuards.jsx
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuthStore, useIsAuthenticated } from '@/store/auth';

// Solo para usuarios logueados
export function ProtectedRoute() {
    const isAuthenticated = useIsAuthenticated();
    const user = useAuthStore((s) => s.user);
    const location = useLocation();

    if (!isAuthenticated || user?.is_active === false) {
        return <Navigate to="/login" replace state={{ from: location }} />;
    }
    return <Outlet />;
}

// Solo para visitantes (login, register): si ya hay sesión, redirige al inicio
export function GuestRoute() {
    const isAuthenticated = useIsAuthenticated();
    return isAuthenticated ? <Navigate to="/" replace /> : <Outlet />;
}
