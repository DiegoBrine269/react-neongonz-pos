import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
    fakeGet,
    formDataToObject,
    httpError,
    renderRoute,
} from '@/test/utils';
import { categories, products, units } from './fixtures';
import ProductForm from './ProductForm';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api', () => ({ api }));

const routes = {
    '/product-categories': categories,
    '/units': units,
    '/products/10': products[0],
    '/products/11': products[1],
};

function renderNew() {
    api.get.mockImplementation(fakeGet(routes));
    renderRoute(<ProductForm />, { path: '/products/new' });
    return userEvent.setup();
}

function renderEdit(id) {
    api.get.mockImplementation(fakeGet(routes));
    renderRoute(<ProductForm />, {
        path: '/products/:id/edit',
        url: `/products/${id}/edit`,
    });
    return userEvent.setup();
}

/** URL y cuerpo (FormData → objeto) de la última llamada a api.post. */
function sent() {
    const [url, body] = api.post.mock.calls.at(-1);
    return { url, body: formDataToObject(body) };
}

async function choose(user, label, option) {
    await user.click(screen.getByRole('combobox', { name: label }));
    await user.click(await screen.findByRole('option', { name: option }));
}

describe('ProductForm', () => {
    beforeEach(() => {
        Object.values(api).forEach((fn) => fn.mockReset());
    });

    describe('nuevo producto', () => {
        it('crea un producto con todos los campos', async () => {
            api.post.mockResolvedValue({
                data: { id: 20, name: 'Letrero LED' },
            });
            const user = renderNew();

            await user.type(screen.getByLabelText('Nombre'), 'Letrero LED');
            await choose(user, 'Categoría', 'Neón');
            await choose(user, 'Unidad de medida', 'Metro cuadrado (m²)');
            await user.type(screen.getByLabelText('Precio de venta'), '1200');
            await user.type(screen.getByLabelText('Costo'), '700.50');
            await user.type(screen.getByLabelText('SKU (opcional)'), ' LED-1 ');
            await user.click(
                screen.getByRole('button', { name: 'Agregar producto' })
            );

            await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
            // multipart: null → '' y booleanos → '1'/'0' (Laravel los convierte)
            expect(sent()).toEqual({
                url: '/products',
                body: {
                    name: 'Letrero LED',
                    sku: 'LED-1',
                    product_category_id: '3',
                    unit_id: '2',
                    description: '',
                    price: '1200',
                    cost: '700.5',
                    is_active: '1',
                    requires_dimensions: '0',
                },
            });
            expect(
                await screen.findByText('Letrero LED agregado.')
            ).toBeInTheDocument();
            expect(screen.getByTestId('location')).toHaveTextContent(
                /^\/products$/
            );
        });

        it('marca si el producto se cotiza por medidas', async () => {
            api.post.mockResolvedValue({
                data: { id: 21, name: 'Letrero' },
            });
            const user = renderNew();
            const byArea = screen.getByRole('switch', {
                name: 'Se cotiza por medidas',
            });
            expect(byArea).not.toBeChecked();

            await user.type(screen.getByLabelText('Nombre'), 'Letrero');
            await choose(user, 'Categoría', 'Neón');
            await choose(user, 'Unidad de medida', 'Metro cuadrado (m²)');
            await user.click(byArea);
            await user.click(
                screen.getByRole('button', { name: 'Agregar producto' })
            );

            await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
            expect(sent().body).toMatchObject({ requires_dimensions: '1' });
        });

        it('calcula el margen mientras se escribe', async () => {
            const user = renderNew();
            await user.type(screen.getByLabelText('Precio de venta'), '200');
            await user.type(screen.getByLabelText('Costo'), '150');
            expect(
                screen.getByText(/25\s?% \(\$50\.00 por unidad\)/)
            ).toBeInTheDocument();
        });

        it('solo ofrece categorías activas', async () => {
            const user = renderNew();
            await user.click(
                screen.getByRole('combobox', { name: 'Categoría' })
            );
            expect(
                await screen.findByRole('option', { name: 'Neón' })
            ).toBeInTheDocument();
            expect(
                screen.getByRole('option', { name: 'Vinil' })
            ).toBeInTheDocument();
            expect(
                screen.queryByRole('option', { name: /Acrílico/ })
            ).not.toBeInTheDocument();
        });

        it('valida obligatorios y montos', async () => {
            const user = renderNew();
            await user.type(screen.getByLabelText('Precio de venta'), '-5');
            await user.click(
                screen.getByRole('button', { name: 'Agregar producto' })
            );

            expect(
                await screen.findByText('Escribe el nombre')
            ).toBeInTheDocument();
            expect(screen.getByText('Elige una categoría')).toBeInTheDocument();
            expect(screen.getByText('Elige una unidad')).toBeInTheDocument();
            expect(
                screen.getByText('No puede ser negativo')
            ).toBeInTheDocument();
            expect(api.post).not.toHaveBeenCalled();
        });

        it('muestra los errores 422 del servidor en su campo', async () => {
            api.post.mockRejectedValue(
                httpError(422, { errors: { sku: ['El SKU ya está en uso.'] } })
            );
            const user = renderNew();
            await user.type(screen.getByLabelText('Nombre'), 'Letrero');
            await choose(user, 'Categoría', 'Neón');
            await choose(user, 'Unidad de medida', 'Pieza (pz)');
            await user.type(screen.getByLabelText('SKU (opcional)'), 'NEON-1');
            await user.click(
                screen.getByRole('button', { name: 'Agregar producto' })
            );

            expect(
                await screen.findByText('El SKU ya está en uso.')
            ).toBeInTheDocument();
        });
    });

    describe('editar producto', () => {
        it('carga los datos y guarda con POST + _method=PUT', async () => {
            api.post.mockResolvedValue({ data: products[0] });
            const user = renderEdit(10);

            await waitFor(() =>
                expect(screen.getByLabelText('Nombre')).toHaveValue(
                    'Letrero neón'
                )
            );
            expect(screen.getByLabelText('Precio de venta')).toHaveValue(150);
            expect(
                screen.getByRole('switch', { name: 'Se cotiza por medidas' })
            ).toBeChecked();

            const price = screen.getByLabelText('Precio de venta');
            await user.clear(price);
            await user.type(price, '175');
            await user.click(
                screen.getByRole('button', { name: 'Guardar cambios' })
            );

            await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
            expect(sent()).toMatchObject({
                url: '/products/10',
                body: {
                    _method: 'PUT',
                    price: '175',
                    cost: '80',
                    requires_dimensions: '1',
                    sku: 'NEON-1',
                },
            });
            // Sin cambios en la foto no se manda nada de foto
            expect(sent().body).not.toHaveProperty('photo');
            expect(sent().body).not.toHaveProperty('remove_photo');
            expect(
                await screen.findByText('Producto actualizado.')
            ).toBeInTheDocument();
        });

        it('envía precio, costo y SKU vacíos como cadena vacía (null en Laravel)', async () => {
            api.post.mockResolvedValue({ data: products[1] });
            const user = renderEdit(11);
            await waitFor(() =>
                expect(screen.getByLabelText('Nombre')).toHaveValue(
                    'Caja de luz'
                )
            );
            await user.click(
                screen.getByRole('button', { name: 'Guardar cambios' })
            );

            await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
            expect(sent()).toEqual({
                url: '/products/11',
                body: {
                    name: 'Caja de luz',
                    sku: '',
                    product_category_id: '4',
                    unit_id: '1',
                    description: 'Acrílico con LED',
                    price: '',
                    cost: '',
                    is_active: '0',
                    requires_dimensions: '0',
                    _method: 'PUT',
                },
            });
        });

        it('conserva su categoría aunque esté inactiva', async () => {
            const user = renderEdit(11);
            await waitFor(() =>
                expect(screen.getByLabelText('Nombre')).toHaveValue(
                    'Caja de luz'
                )
            );
            await user.click(
                screen.getByRole('combobox', { name: 'Categoría' })
            );
            expect(
                await screen.findByRole('option', {
                    name: 'Acrílico (inactiva)',
                })
            ).toBeInTheDocument();
        });

        it('muestra "Producto no encontrado" con 404', async () => {
            renderEdit(999);
            expect(
                await screen.findByText('Producto no encontrado')
            ).toBeInTheDocument();
        });
    });
});
