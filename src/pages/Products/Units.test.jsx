import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fakeGet, httpError, renderRoute } from '@/test/utils';
import { units } from './fixtures';
import Units from './Units';

const api = vi.hoisted(() => ({
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
}));
vi.mock('@/lib/api', () => ({ api }));

function setup(list = units) {
    api.get.mockImplementation(fakeGet({ '/units': list }));
    renderRoute(<Units />, { path: '/products/units' });
    return userEvent.setup();
}

const menu = async (user, name, item) => {
    await user.click(
        screen.getByRole('button', { name: `Acciones de ${name}` })
    );
    await user.click(await screen.findByRole('menuitem', { name: item }));
};

describe('Units', () => {
    beforeEach(() => {
        Object.values(api).forEach((fn) => fn.mockReset());
    });

    it('lista nombre, símbolo y número de productos', async () => {
        setup();
        const pieza = (
            await screen.findByRole('button', { name: 'Pieza' })
        ).closest('tr');
        expect(within(pieza).getByText('pz')).toBeInTheDocument();
        expect(within(pieza).getByText('2')).toBeInTheDocument();
    });

    it('crea una unidad', async () => {
        api.post.mockResolvedValue({ data: { id: 3, name: 'Metro lineal' } });
        const user = setup();
        await screen.findByText('Pieza');

        await user.click(screen.getByRole('button', { name: /Nueva unidad/ }));
        const dialog = await screen.findByRole('dialog');
        await user.type(
            within(dialog).getByLabelText('Nombre'),
            'Metro lineal'
        );
        await user.type(within(dialog).getByLabelText('Símbolo'), ' ml ');
        await user.click(
            within(dialog).getByRole('button', { name: 'Crear unidad' })
        );

        await waitFor(() =>
            expect(api.post).toHaveBeenCalledWith('/units', {
                name: 'Metro lineal',
                symbol: 'ml',
            })
        );
        expect(
            await screen.findByText('Metro lineal creada.')
        ).toBeInTheDocument();
    });

    it('valida nombre y símbolo', async () => {
        const user = setup();
        await screen.findByText('Pieza');
        await user.click(screen.getByRole('button', { name: /Nueva unidad/ }));
        const dialog = await screen.findByRole('dialog');

        await user.type(
            within(dialog).getByLabelText('Símbolo'),
            'x'.repeat(21)
        );
        await user.click(
            within(dialog).getByRole('button', { name: 'Crear unidad' })
        );

        expect(
            await within(dialog).findByText('Escribe el nombre')
        ).toBeInTheDocument();
        expect(
            within(dialog).getByText('Máximo 20 caracteres')
        ).toBeInTheDocument();
        expect(api.post).not.toHaveBeenCalled();
    });

    it('al editar avisa cuántos productos la usan', async () => {
        api.put.mockResolvedValue({ data: {} });
        const user = setup();
        await screen.findByText('Pieza');

        await user.click(screen.getByRole('button', { name: 'Pieza' }));
        const dialog = await screen.findByRole('dialog');
        expect(
            within(dialog).getByText(
                /La usan 2 productos; el cambio se verá en todos/
            )
        ).toBeInTheDocument();

        const symbol = within(dialog).getByLabelText('Símbolo');
        await user.clear(symbol);
        await user.type(symbol, 'pza');
        await user.click(
            within(dialog).getByRole('button', { name: 'Guardar cambios' })
        );

        await waitFor(() =>
            expect(api.put).toHaveBeenCalledWith('/units/1', {
                name: 'Pieza',
                symbol: 'pza',
            })
        );
        expect(
            await screen.findByText('Unidad actualizada.')
        ).toBeInTheDocument();
    });

    it('muestra errores 422 del servidor', async () => {
        api.post.mockRejectedValue(
            httpError(422, {
                errors: { symbol: ['El símbolo ya está en uso.'] },
            })
        );
        const user = setup();
        await screen.findByText('Pieza');
        await user.click(screen.getByRole('button', { name: /Nueva unidad/ }));
        const dialog = await screen.findByRole('dialog');
        await user.type(within(dialog).getByLabelText('Nombre'), 'Piezas');
        await user.type(within(dialog).getByLabelText('Símbolo'), 'pz');
        await user.click(
            within(dialog).getByRole('button', { name: 'Crear unidad' })
        );

        expect(
            await within(dialog).findByText('El símbolo ya está en uso.')
        ).toBeInTheDocument();
    });

    it('no puede eliminar una unidad en uso (409)', async () => {
        api.delete.mockRejectedValue(
            httpError(409, {
                message:
                    'Esta unidad la usan productos y no se puede eliminar.',
            })
        );
        const user = setup();
        await screen.findByText('Pieza');
        await menu(user, 'Pieza', /Eliminar/);

        const confirm = await screen.findByRole('alertdialog');
        expect(
            within(confirm).getByText(/La usan 2 productos/)
        ).toBeInTheDocument();
        await user.click(
            within(confirm).getByRole('button', { name: 'Eliminar' })
        );

        expect(
            await screen.findByText(
                'Esta unidad la usan productos y no se puede eliminar.'
            )
        ).toBeInTheDocument();
    });

    it('elimina una unidad sin productos', async () => {
        api.delete.mockResolvedValue({});
        const user = setup();
        await screen.findByText('Metro cuadrado');
        await menu(user, 'Metro cuadrado', /Eliminar/);
        await user.click(
            within(await screen.findByRole('alertdialog')).getByRole('button', {
                name: 'Eliminar',
            })
        );

        await waitFor(() =>
            expect(api.delete).toHaveBeenCalledWith('/units/2')
        );
        expect(
            await screen.findByText('Metro cuadrado eliminada.')
        ).toBeInTheDocument();
    });

    it('muestra un estado vacío', async () => {
        setup([]);
        expect(
            await screen.findByText('Aún no hay unidades')
        ).toBeInTheDocument();
    });
});
