import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fakeGet, httpError, renderRoute } from '@/test/utils';
import { categories, products } from './fixtures';
import ProductsList from './ProductsList';

const api = vi.hoisted(() => ({
    get: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
}));
vi.mock('@/lib/api', () => ({ api }));

function setup(list = products) {
    api.get.mockImplementation(
        fakeGet({ '/products': list, '/product-categories': categories })
    );
    renderRoute(<ProductsList />, { path: '/products' });
    return userEvent.setup();
}

const row = (name) => screen.getByRole('link', { name }).closest('tr');
const visibleNames = () =>
    screen
        .getAllByRole('row')
        .slice(1)
        .map((r) => within(r).getAllByRole('link')[0].textContent);

async function chooseOption(user, label, option) {
    await user.click(screen.getByRole('combobox', { name: label }));
    await user.click(await screen.findByRole('option', { name: option }));
}

describe('ProductsList', () => {
    beforeEach(() => {
        Object.values(api).forEach((fn) => fn.mockReset());
    });

    it('lista productos con categoría, precio, costo, margen y estado', async () => {
        setup();
        await screen.findByText('Letrero neón');

        const neon = within(row('Letrero neón'));
        expect(neon.getByText('NEON-1 · Metro cuadrado')).toBeInTheDocument();
        expect(neon.getByText('Neón')).toBeInTheDocument();
        expect(neon.getByText('$150.00')).toBeInTheDocument();
        expect(neon.getByText('$80.00')).toBeInTheDocument();
        expect(neon.getByText(/46\.7\s?%/)).toBeInTheDocument(); // (150 - 80) / 150
        expect(neon.getByText('Activo')).toBeInTheDocument();

        const box = within(row('Caja de luz'));
        expect(box.getAllByText('—')).toHaveLength(3); // sin precio, costo ni margen
        expect(box.getByText('Inactivo')).toBeInTheDocument();
        expect(row('Caja de luz')).toHaveClass('opacity-60');

        // Margen negativo en rojo
        expect(within(row('Oferta especial')).getByText(/-20\s?%/)).toHaveClass(
            'text-destructive'
        );

        expect(screen.getByText('3 productos')).toBeInTheDocument();
    });

    it('marca los productos que se cotizan por medidas', async () => {
        setup();
        await screen.findByRole('link', { name: 'Letrero neón' });

        expect(
            within(row('Letrero neón')).getByText('Por medidas')
        ).toBeInTheDocument();
        expect(
            within(row('Caja de luz')).queryByText('Por medidas')
        ).not.toBeInTheDocument();
    });

    it('busca por nombre o SKU sin importar acentos', async () => {
        setup();
        await screen.findByText('Letrero neón');
        const search = screen.getByLabelText('Buscar productos');

        fireEvent.change(search, { target: { value: 'NEON' } });
        expect(visibleNames()).toEqual(['Letrero neón']);

        fireEvent.change(search, { target: { value: 'of-1' } });
        expect(visibleNames()).toEqual(['Oferta especial']);
    });

    it('filtra por categoría y por estado', async () => {
        const user = setup();
        await screen.findByText('Letrero neón');

        await chooseOption(user, 'Filtrar por categoría', 'Neón');
        expect(visibleNames()).toEqual(['Letrero neón', 'Oferta especial']);

        await chooseOption(
            user,
            'Filtrar por categoría',
            'Todas las categorías'
        );
        await chooseOption(user, 'Filtrar por estado', 'Inactivos');
        expect(visibleNames()).toEqual(['Caja de luz']);
    });

    it('muestra "Sin resultados" si los filtros no coinciden', async () => {
        setup();
        await screen.findByText('Letrero neón');
        fireEvent.change(screen.getByLabelText('Buscar productos'), {
            target: { value: 'zzz' },
        });
        expect(screen.getByText('Sin resultados')).toBeInTheDocument();
    });

    it('muestra un estado vacío con botón para agregar', async () => {
        setup([]);
        expect(
            await screen.findByText('Aún no hay productos')
        ).toBeInTheDocument();
        expect(
            screen.getAllByRole('link', { name: /Nuevo producto/ })[0]
        ).toHaveAttribute('href', '/products/new');
    });

    it('desactiva un producto activo con PATCH', async () => {
        api.patch.mockResolvedValue({ data: {} });
        const user = setup();
        await screen.findByText('Letrero neón');

        await user.click(
            screen.getByRole('button', { name: 'Acciones de Letrero neón' })
        );
        await user.click(
            await screen.findByRole('menuitem', { name: /Desactivar/ })
        );

        await waitFor(() =>
            expect(api.patch).toHaveBeenCalledWith('/products/10', {
                is_active: false,
            })
        );
        expect(
            await screen.findByText('Letrero neón desactivado.')
        ).toBeInTheDocument();
    });

    it('ofrece "Activar" para un producto inactivo', async () => {
        api.patch.mockResolvedValue({ data: {} });
        const user = setup();
        await screen.findByText('Caja de luz');

        await user.click(
            screen.getByRole('button', { name: 'Acciones de Caja de luz' })
        );
        await user.click(
            await screen.findByRole('menuitem', { name: /Activar/ })
        );

        await waitFor(() =>
            expect(api.patch).toHaveBeenCalledWith('/products/11', {
                is_active: true,
            })
        );
    });

    it('si no se puede eliminar (409) muestra el mensaje del backend', async () => {
        api.delete.mockRejectedValue(
            httpError(409, {
                message:
                    'Este producto ya aparece en cotizaciones y no se puede eliminar. Desactívalo en su lugar.',
            })
        );
        const user = setup();
        await screen.findByText('Letrero neón');

        await user.click(
            screen.getByRole('button', { name: 'Acciones de Letrero neón' })
        );
        await user.click(
            await screen.findByRole('menuitem', { name: /Eliminar/ })
        );
        const confirm = await screen.findByRole('alertdialog');
        expect(
            within(confirm).getByText('¿Eliminar Letrero neón?')
        ).toBeInTheDocument();
        await user.click(
            within(confirm).getByRole('button', { name: 'Eliminar' })
        );

        await waitFor(() =>
            expect(api.delete).toHaveBeenCalledWith('/products/10')
        );
        expect(
            await screen.findByText(/Desactívalo en su lugar/)
        ).toBeInTheDocument();
    });
});
