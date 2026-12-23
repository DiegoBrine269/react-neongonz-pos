import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fakeGet, httpError, renderRoute } from '@/test/utils';
import CustomerForm from './CustomerForm';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn() }));
vi.mock('@/lib/api', () => ({ api }));

const ana = {
    id: 1,
    first_name: 'Ana',
    last_name: 'López',
    email: null,
    phone: '5511112222',
};

function renderNew() {
    api.get.mockImplementation(fakeGet({}));
    renderRoute(<CustomerForm />, { path: '/customers/new' });
    return userEvent.setup();
}

function renderEdit(id = 1) {
    api.get.mockImplementation(fakeGet({ '/customers/1': ana }));
    renderRoute(<CustomerForm />, {
        path: '/customers/:id/edit',
        url: `/customers/${id}/edit`,
    });
    return userEvent.setup();
}

async function fill(
    user,
    { first = 'Eva', last = 'Ruiz', email, phone = '5599990000' } = {}
) {
    await user.type(screen.getByLabelText('Nombre'), first);
    await user.type(screen.getByLabelText('Apellido'), last);
    if (email)
        await user.type(screen.getByLabelText('Correo (opcional)'), email);
    await user.type(screen.getByLabelText('Teléfono'), phone);
}

describe('CustomerForm', () => {
    beforeEach(() => {
        Object.values(api).forEach((fn) => fn.mockReset());
    });

    describe('nuevo cliente', () => {
        it('registra y normaliza el correo', async () => {
            api.post.mockResolvedValue({
                data: { id: 9, first_name: 'Eva', last_name: 'Ruiz' },
            });
            const user = renderNew();

            await fill(user, {
                first: '  Eva ',
                email: ' EVA@X.COM ',
                phone: ' 5599990000 ',
            });
            await user.click(
                screen.getByRole('button', { name: 'Registrar cliente' })
            );

            await waitFor(() =>
                expect(api.post).toHaveBeenCalledWith('/customers', {
                    first_name: 'Eva',
                    last_name: 'Ruiz',
                    email: 'eva@x.com',
                    phone: '5599990000',
                })
            );
            expect(
                await screen.findByText('Eva Ruiz registrado.')
            ).toBeInTheDocument();
            expect(screen.getByTestId('location')).toHaveTextContent(
                /^\/customers$/
            );
        });

        it.each([
            ['55 1234 5678'],
            ['(55) 1234-5678'],
            ['+52 55 1234 5678'],
            ['+52 1 55 1234 5678'],
        ])(
            'manda el teléfono sin espacios ni lada: "%s" → 5512345678',
            async (phone) => {
                api.post.mockResolvedValue({
                    data: { id: 9, first_name: 'Eva', last_name: 'Ruiz' },
                });
                const user = renderNew();
                await fill(user, { phone });
                await user.click(
                    screen.getByRole('button', { name: 'Registrar cliente' })
                );
                await waitFor(() =>
                    expect(api.post.mock.calls[0][1]).toMatchObject({
                        phone: '5512345678',
                    })
                );
            }
        );

        it('rechaza un teléfono con menos de 10 dígitos', async () => {
            const user = renderNew();
            await fill(user, { phone: '55 1234 567' });
            await user.click(
                screen.getByRole('button', { name: 'Registrar cliente' })
            );

            expect(
                await screen.findByText(
                    'El teléfono debe tener al menos 10 dígitos.'
                )
            ).toBeInTheDocument();
            expect(api.post).not.toHaveBeenCalled();
        });

        it('sin correo lo manda como null', async () => {
            api.post.mockResolvedValue({
                data: { id: 9, first_name: 'Eva', last_name: 'Ruiz' },
            });
            const user = renderNew();
            await fill(user);
            await user.click(
                screen.getByRole('button', { name: 'Registrar cliente' })
            );
            await waitFor(() =>
                expect(api.post.mock.calls[0][1]).toMatchObject({
                    email: null,
                    phone: '5599990000',
                })
            );
        });

        it('valida los campos obligatorios (el correo no lo es)', async () => {
            const user = renderNew();
            await user.click(
                screen.getByRole('button', { name: 'Registrar cliente' })
            );

            expect(
                await screen.findByText('Escribe el nombre')
            ).toBeInTheDocument();
            expect(screen.getByText('Escribe el apellido')).toBeInTheDocument();
            expect(screen.getByText('Escribe el teléfono')).toBeInTheDocument();
            expect(
                screen.queryByText('Correo inválido')
            ).not.toBeInTheDocument();
            expect(api.post).not.toHaveBeenCalled();
        });

        it('valida el formato del correo si se captura', async () => {
            const user = renderNew();
            await fill(user, { email: 'no-es-correo' });
            await user.click(
                screen.getByRole('button', { name: 'Registrar cliente' })
            );

            expect(
                await screen.findByText('Correo inválido')
            ).toBeInTheDocument();
            expect(api.post).not.toHaveBeenCalled();
        });

        it('muestra los errores 422 del servidor en su campo', async () => {
            api.post.mockRejectedValue(
                httpError(422, {
                    errors: { email: ['El correo ya está en uso.'] },
                })
            );
            const user = renderNew();
            await fill(user, { email: 'eva@x.com' });
            await user.click(
                screen.getByRole('button', { name: 'Registrar cliente' })
            );

            expect(
                await screen.findByText('El correo ya está en uso.')
            ).toBeInTheDocument();
            expect(screen.getByLabelText('Correo (opcional)')).toHaveAttribute(
                'aria-invalid',
                'true'
            );
            expect(screen.getByTestId('location')).toHaveTextContent(
                '/customers/new'
            );
        });

        it('avisa en el campo si el teléfono ya lo tiene otro cliente', async () => {
            api.post.mockRejectedValue(
                httpError(422, {
                    errors: { phone: ['Ya hay un cliente con este teléfono.'] },
                })
            );
            const user = renderNew();
            await fill(user, { phone: '55 1234 5678' });
            await user.click(
                screen.getByRole('button', { name: 'Registrar cliente' })
            );

            expect(
                await screen.findByText('Ya hay un cliente con este teléfono.')
            ).toBeInTheDocument();
            expect(screen.getByLabelText('Teléfono')).toHaveAttribute(
                'aria-invalid',
                'true'
            );
        });

        it('muestra un aviso si falla por otra razón', async () => {
            api.post.mockRejectedValue(httpError(500, {}));
            const user = renderNew();
            await fill(user);
            await user.click(
                screen.getByRole('button', { name: 'Registrar cliente' })
            );
            expect(
                await screen.findByText('No se pudo guardar el cliente.')
            ).toBeInTheDocument();
        });

        it('Cancelar regresa a la lista', () => {
            renderNew();
            expect(
                screen.getByRole('link', { name: 'Cancelar' })
            ).toHaveAttribute('href', '/customers');
        });
    });

    describe('editar cliente', () => {
        it('carga los datos y guarda con PUT', async () => {
            api.put.mockResolvedValue({ data: ana });
            const user = renderEdit();

            await waitFor(() =>
                expect(screen.getByLabelText('Nombre')).toHaveValue('Ana')
            );
            expect(screen.getByText('Ana López')).toBeInTheDocument(); // subtítulo
            // Sin correo, el campo queda vacío
            expect(screen.getByLabelText('Correo (opcional)')).toHaveValue('');
            expect(screen.getByLabelText('Teléfono')).toHaveValue('5511112222');

            const last = screen.getByLabelText('Apellido');
            await user.clear(last);
            await user.type(last, 'López Díaz');
            await user.click(
                screen.getByRole('button', { name: 'Guardar cambios' })
            );

            await waitFor(() =>
                expect(api.put).toHaveBeenCalledWith('/customers/1', {
                    first_name: 'Ana',
                    last_name: 'López Díaz',
                    email: null,
                    phone: '5511112222',
                })
            );
            expect(
                await screen.findByText('Cliente actualizado.')
            ).toBeInTheDocument();
        });

        it('muestra "Cliente no encontrado" con 404', async () => {
            renderEdit(999);
            expect(
                await screen.findByText('Cliente no encontrado')
            ).toBeInTheDocument();
            expect(
                screen.getByRole('link', { name: 'Ver clientes' })
            ).toHaveAttribute('href', '/customers');
        });
    });
});
