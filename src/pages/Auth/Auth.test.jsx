import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { httpError } from '@/test/utils';
import { useAuthStore } from '@/store/auth';
import Login from './Login';
import Register from './Register';

const api = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock('@/lib/api', () => ({ api }));

const INACTIVE =
    'Tu cuenta aún no está autorizada. Pide al administrador que la active.';

function renderAuth(url) {
    render(
        <MemoryRouter initialEntries={[url]}>
            <Routes>
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
                <Route path="/" element={<p>Inicio</p>} />
            </Routes>
        </MemoryRouter>
    );
    return userEvent.setup();
}

describe('Autorización de usuarios (users.is_active)', () => {
    beforeEach(() => {
        api.post.mockReset();
        useAuthStore.getState().clearSession();
    });

    it('al registrarse no inicia sesión: regresa al login con el aviso', async () => {
        api.post.mockResolvedValue({
            data: {
                user: { id: 3, is_active: false },
                message:
                    'Cuenta creada. Podrás entrar cuando el administrador la autorice.',
            },
        });
        const user = renderAuth('/register');

        await user.type(screen.getByLabelText('Nombre'), 'Ana');
        await user.type(screen.getByLabelText('Apellido'), 'López');
        await user.type(screen.getByLabelText('Correo'), 'ana@x.com');
        await user.type(screen.getByLabelText('Contraseña'), 'secreto123');
        await user.type(
            screen.getByLabelText('Confirmar contraseña'),
            'secreto123'
        );
        await user.click(screen.getByRole('button', { name: 'Crear cuenta' }));

        expect(
            await screen.findByText(
                'Cuenta creada. Podrás entrar cuando el administrador la autorice.'
            )
        ).toBeInTheDocument();
        expect(
            screen.getByRole('button', { name: 'Entrar' })
        ).toBeInTheDocument();
        expect(useAuthStore.getState().token).toBeNull();
    });

    it('si la cuenta no está autorizada, el login muestra el aviso y no guarda sesión', async () => {
        api.post.mockRejectedValue(
            httpError(403, { message: INACTIVE, code: 'inactive_user' })
        );
        const user = renderAuth('/login');

        await user.type(screen.getByLabelText('Correo'), 'ana@x.com');
        await user.type(screen.getByLabelText('Contraseña'), 'secreto123');
        await user.click(screen.getByRole('button', { name: 'Entrar' }));

        expect(await screen.findByText(INACTIVE)).toBeInTheDocument();
        expect(useAuthStore.getState().token).toBeNull();
    });

    it('con una cuenta autorizada entra normalmente', async () => {
        api.post.mockResolvedValue({
            data: { user: { id: 1, is_active: true }, token: 'abc' },
        });
        const user = renderAuth('/login');

        await user.type(screen.getByLabelText('Correo'), 'ana@x.com');
        await user.type(screen.getByLabelText('Contraseña'), 'secreto123');
        await user.click(screen.getByRole('button', { name: 'Entrar' }));

        expect(await screen.findByText('Inicio')).toBeInTheDocument();
        await waitFor(() => expect(useAuthStore.getState().token).toBe('abc'));
    });
});
