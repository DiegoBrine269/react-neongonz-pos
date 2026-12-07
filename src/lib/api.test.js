import { beforeEach, describe, expect, it } from 'vitest';
import { useAuthStore } from '@/store/auth';
import { api } from './api';

/** Hace que la siguiente petición falle con `status` y `data`. */
function respondWith(status, data = {}) {
    api.defaults.adapter = (config) =>
        Promise.reject(
            Object.assign(new Error(`HTTP ${status}`), {
                config,
                response: { status, data, config, headers: {} },
            })
        );
}

describe('api › sesión', () => {
    beforeEach(() => {
        useAuthStore.getState().setSession({ user: { id: 1 }, token: 'abc' });
    });

    it('un 401 cierra la sesión', async () => {
        respondWith(401);
        await expect(api.get('/customers')).rejects.toBeTruthy();
        expect(useAuthStore.getState().token).toBeNull();
    });

    it('un 403 por cuenta no autorizada cierra la sesión', async () => {
        respondWith(403, { code: 'inactive_user', message: 'No autorizada' });
        await expect(api.get('/customers')).rejects.toBeTruthy();
        expect(useAuthStore.getState().token).toBeNull();
    });

    it('otros 403 no cierran la sesión', async () => {
        respondWith(403, { message: 'Prohibido' });
        await expect(api.get('/customers')).rejects.toBeTruthy();
        expect(useAuthStore.getState().token).toBe('abc');
    });
});
