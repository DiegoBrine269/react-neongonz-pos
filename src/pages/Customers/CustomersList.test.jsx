import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fakeGet, httpError, renderRoute } from '@/test/utils';
import CustomersList from './CustomersList';

const api = vi.hoisted(() => ({ get: vi.fn(), delete: vi.fn() }));
vi.mock('@/lib/api', () => ({ api }));

const customers = [
    {
        id: 1,
        first_name: 'Ana',
        last_name: 'López',
        email: 'ana@x.com',
        phone: '5511112222',
    },
    {
        id: 2,
        first_name: 'Luis',
        last_name: 'Pérez',
        email: null,
        phone: '5533334444',
    },
];

function setup(list = customers) {
    api.get.mockImplementation(fakeGet({ '/customers': list }));
    renderRoute(<CustomersList />, { path: '/customers' });
    return userEvent.setup();
}

const openRowMenu = async (user, name) => {
    await user.click(
        screen.getByRole('button', { name: `Acciones de ${name}` })
    );
};

describe('CustomersList', () => {
    beforeEach(() => {
        Object.values(api).forEach((fn) => fn.mockReset());
    });

    it('lista los clientes con correo y teléfono', async () => {
        setup();

        const ana = (
            await screen.findByRole('link', { name: 'Ana López' })
        ).closest('tr');
        expect(within(ana).getByText('ana@x.com')).toBeInTheDocument();
        // En la columna y, en móvil, debajo del nombre
        expect(within(ana).getAllByText('5511112222').length).toBeGreaterThan(
            0
        );

        const luis = screen
            .getByRole('link', { name: 'Luis Pérez' })
            .closest('tr');
        expect(within(luis).getByText('—')).toBeInTheDocument(); // sin correo

        expect(screen.getByText('2 registrados')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Ana López' })).toHaveAttribute(
            'href',
            '/customers/1/edit'
        );
    });

    it('busca sin importar acentos ni mayúsculas', async () => {
        setup();
        await screen.findByText('Ana López');
        const search = screen.getByLabelText('Buscar clientes');

        fireEvent.change(search, { target: { value: 'PEREZ' } });
        expect(screen.queryByText('Ana López')).not.toBeInTheDocument();
        expect(screen.getByText('Luis Pérez')).toBeInTheDocument();

        fireEvent.change(search, { target: { value: '5511' } });
        expect(screen.getByText('Ana López')).toBeInTheDocument();
        expect(screen.queryByText('Luis Pérez')).not.toBeInTheDocument();
    });

    it('muestra "Sin resultados" cuando la búsqueda no coincide', async () => {
        setup();
        await screen.findByText('Ana López');
        fireEvent.change(screen.getByLabelText('Buscar clientes'), {
            target: { value: 'zzz' },
        });
        expect(screen.getByText('Sin resultados')).toBeInTheDocument();
        expect(
            screen.getByText('Ningún cliente coincide con “zzz”.')
        ).toBeInTheDocument();
    });

    it('muestra un estado vacío con botón para registrar', async () => {
        setup([]);
        expect(
            await screen.findByText('Aún no hay clientes')
        ).toBeInTheDocument();
        const links = screen.getAllByRole('link', { name: /Nuevo cliente/ });
        expect(links[0]).toHaveAttribute('href', '/customers/new');
    });

    it('edita desde el menú de la fila', async () => {
        const user = setup();
        await screen.findByText('Ana López');
        await openRowMenu(user, 'Ana López');
        await user.click(
            await screen.findByRole('menuitem', { name: /Editar/ })
        );
        expect(screen.getByTestId('location')).toHaveTextContent(
            '/customers/1/edit'
        );
    });

    it('elimina un cliente tras confirmar', async () => {
        api.delete.mockResolvedValue({});
        const user = setup();
        await screen.findByText('Luis Pérez');

        await openRowMenu(user, 'Luis Pérez');
        await user.click(
            await screen.findByRole('menuitem', { name: /Eliminar/ })
        );
        const confirm = await screen.findByRole('alertdialog');
        expect(
            within(confirm).getByText('¿Eliminar a Luis Pérez?')
        ).toBeInTheDocument();
        await user.click(
            within(confirm).getByRole('button', { name: 'Eliminar' })
        );

        await waitFor(() =>
            expect(api.delete).toHaveBeenCalledWith('/customers/2')
        );
        expect(
            await screen.findByText('Luis Pérez eliminado.')
        ).toBeInTheDocument();
    });

    it('muestra el mensaje del backend si no se puede eliminar (409)', async () => {
        api.delete.mockRejectedValue(
            httpError(409, {
                message:
                    'Este cliente tiene cotizaciones registradas y no se puede eliminar.',
            })
        );
        const user = setup();
        await screen.findByText('Ana López');

        await openRowMenu(user, 'Ana López');
        await user.click(
            await screen.findByRole('menuitem', { name: /Eliminar/ })
        );
        await user.click(
            within(await screen.findByRole('alertdialog')).getByRole('button', {
                name: 'Eliminar',
            })
        );

        expect(
            await screen.findByText(
                'Este cliente tiene cotizaciones registradas y no se puede eliminar.'
            )
        ).toBeInTheDocument();
    });

    it('cancelar la confirmación no elimina', async () => {
        const user = setup();
        await screen.findByText('Ana López');
        await openRowMenu(user, 'Ana López');
        await user.click(
            await screen.findByRole('menuitem', { name: /Eliminar/ })
        );
        await user.click(
            within(await screen.findByRole('alertdialog')).getByRole('button', {
                name: 'Cancelar',
            })
        );
        await waitFor(() =>
            expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
        );
        expect(api.delete).not.toHaveBeenCalled();
    });
});
