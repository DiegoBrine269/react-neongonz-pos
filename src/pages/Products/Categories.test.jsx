import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fakeGet, httpError, renderRoute } from '@/test/utils';
import { categories } from './fixtures';
import Categories from './Categories';

const api = vi.hoisted(() => ({
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
}));
vi.mock('@/lib/api', () => ({ api }));

function setup(list = categories) {
    api.get.mockImplementation(fakeGet({ '/product-categories': list }));
    renderRoute(<Categories />, { path: '/products/categories' });
    return userEvent.setup();
}

const row = (name) => screen.getByRole('button', { name }).closest('tr');
const menu = async (user, name, item) => {
    await user.click(
        screen.getByRole('button', { name: `Acciones de ${name}` })
    );
    await user.click(await screen.findByRole('menuitem', { name: item }));
};

describe('Categories', () => {
    beforeEach(() => {
        Object.values(api).forEach((fn) => fn.mockReset());
    });

    it('pide todas las categorías (también las inactivas)', async () => {
        setup();
        await screen.findByText('Neón');
        expect(api.get).toHaveBeenCalledWith('/product-categories', {
            params: { all: 1 },
        });
    });

    it('lista nombre, descripción, número de productos y estado', async () => {
        setup();
        await screen.findByText('Neón');

        const neon = within(row('Neón'));
        expect(neon.getByText('Letreros de neón flex')).toBeInTheDocument();
        expect(neon.getByText('1')).toBeInTheDocument();
        expect(neon.getByText('Activa')).toBeInTheDocument();

        expect(
            within(row('Acrílico')).getByText('Inactiva')
        ).toBeInTheDocument();
        expect(row('Acrílico')).toHaveClass('opacity-60');
    });

    it('crea una categoría desde el diálogo', async () => {
        api.post.mockResolvedValue({ data: { id: 9, name: 'Lona' } });
        const user = setup();
        await screen.findByText('Neón');

        await user.click(
            screen.getByRole('button', { name: /Nueva categoría/ })
        );
        const dialog = await screen.findByRole('dialog');
        await user.type(within(dialog).getByLabelText('Nombre'), '  Lona ');
        await user.click(
            within(dialog).getByRole('button', { name: 'Crear categoría' })
        );

        await waitFor(() =>
            expect(api.post).toHaveBeenCalledWith('/product-categories', {
                name: 'Lona',
                description: null,
                is_active: true,
            })
        );
        expect(await screen.findByText('Lona creada.')).toBeInTheDocument();
        await waitFor(() =>
            expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
        );
    });

    it('valida el nombre y muestra errores 422', async () => {
        api.post.mockRejectedValue(
            httpError(422, {
                errors: { name: ['Ya existe una categoría con ese nombre.'] },
            })
        );
        const user = setup();
        await screen.findByText('Neón');

        await user.click(
            screen.getByRole('button', { name: /Nueva categoría/ })
        );
        const dialog = await screen.findByRole('dialog');
        await user.click(
            within(dialog).getByRole('button', { name: 'Crear categoría' })
        );
        expect(
            await within(dialog).findByText('Escribe el nombre')
        ).toBeInTheDocument();
        expect(api.post).not.toHaveBeenCalled();

        await user.type(within(dialog).getByLabelText('Nombre'), 'Neón');
        await user.click(
            within(dialog).getByRole('button', { name: 'Crear categoría' })
        );
        expect(
            await within(dialog).findByText(
                'Ya existe una categoría con ese nombre.'
            )
        ).toBeInTheDocument();
    });

    it('edita con los datos cargados', async () => {
        api.put.mockResolvedValue({ data: {} });
        const user = setup();
        await screen.findByText('Neón');

        await user.click(screen.getByRole('button', { name: 'Neón' }));
        const dialog = await screen.findByRole('dialog');
        expect(within(dialog).getByLabelText('Nombre')).toHaveValue('Neón');
        expect(
            within(dialog).getByLabelText('Descripción (opcional)')
        ).toHaveValue('Letreros de neón flex');

        await user.click(within(dialog).getByRole('switch'));
        await user.click(
            within(dialog).getByRole('button', { name: 'Guardar cambios' })
        );

        await waitFor(() =>
            expect(api.put).toHaveBeenCalledWith('/product-categories/3', {
                name: 'Neón',
                description: 'Letreros de neón flex',
                is_active: false,
            })
        );
    });

    it('activa una categoría inactiva desde el menú', async () => {
        api.patch.mockResolvedValue({ data: {} });
        const user = setup();
        await screen.findByText('Acrílico');
        await menu(user, 'Acrílico', /Activar/);
        await waitFor(() =>
            expect(api.patch).toHaveBeenCalledWith('/product-categories/4', {
                is_active: true,
            })
        );
        expect(
            await screen.findByText('Acrílico activada.')
        ).toBeInTheDocument();
    });

    it('avisa antes de eliminar una categoría con productos', async () => {
        api.delete.mockRejectedValue(
            httpError(409, {
                message:
                    'Esta categoría tiene productos y no se puede eliminar. Desactívala en su lugar.',
            })
        );
        const user = setup();
        await screen.findByText('Neón');
        await menu(user, 'Neón', /Eliminar/);

        const confirm = await screen.findByRole('alertdialog');
        expect(
            within(confirm).getByText(
                /Tiene 1 productos, así que no se podrá eliminar/
            )
        ).toBeInTheDocument();
        await user.click(
            within(confirm).getByRole('button', { name: 'Eliminar' })
        );
        expect(
            await screen.findByText(/Desactívala en su lugar/)
        ).toBeInTheDocument();
    });

    it('elimina una categoría sin productos', async () => {
        api.delete.mockResolvedValue({});
        const user = setup();
        await screen.findByText('Vinil');
        await menu(user, 'Vinil', /Eliminar/);

        const confirm = await screen.findByRole('alertdialog');
        expect(
            within(confirm).getByText('Esta acción no se puede deshacer.')
        ).toBeInTheDocument();
        await user.click(
            within(confirm).getByRole('button', { name: 'Eliminar' })
        );

        await waitFor(() =>
            expect(api.delete).toHaveBeenCalledWith('/product-categories/5')
        );
        expect(await screen.findByText('Vinil eliminada.')).toBeInTheDocument();
    });

    it('muestra un estado vacío', async () => {
        setup([]);
        expect(
            await screen.findByText('Aún no hay categorías')
        ).toBeInTheDocument();
    });
});
