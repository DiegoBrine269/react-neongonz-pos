import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toProductFormData } from '@/api/products';
import {
    fakeGet,
    formDataToObject,
    httpError,
    renderRoute,
} from '@/test/utils';
import { categories, products, units } from './fixtures';
import ProductForm from './ProductForm';
import ProductsList from './ProductsList';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api', () => ({ api }));

const routes = {
    '/products': products,
    '/product-categories': categories,
    '/units': units,
    '/products/10': products[0], // con foto
    '/products/11': products[1], // sin foto
};

function renderEdit(id) {
    api.get.mockImplementation(fakeGet(routes));
    renderRoute(<ProductForm />, {
        path: '/products/:id/edit',
        url: `/products/${id}/edit`,
    });
    return userEvent.setup({ applyAccept: false });
}

const image = (name = 'letrero.png', type = 'image/png', bytes = 1024) =>
    new File([new Uint8Array(bytes)], name, { type });

const photoInput = () => screen.getByLabelText('Foto (opcional)');
const preview = () => screen.queryByRole('img', { name: 'Foto del producto' });
const sentBody = () => formDataToObject(api.post.mock.calls.at(-1)[1]);
const waitForLoaded = (name) =>
    waitFor(() => expect(screen.getByLabelText('Nombre')).toHaveValue(name));
const save = (user) =>
    user.click(screen.getByRole('button', { name: 'Guardar cambios' }));

describe('Foto del producto', () => {
    beforeEach(() => {
        Object.values(api).forEach((fn) => fn.mockReset());
        api.post.mockResolvedValue({ data: products[0] });
    });

    it('muestra la foto guardada usando la URL firmada', async () => {
        renderEdit(10);
        await waitForLoaded('Letrero neón');
        expect(preview()).toHaveAttribute(
            'src',
            'https://signed.test/products/neon.jpg?expires=1'
        );
        expect(
            screen.getByRole('button', { name: /Cambiar foto/ })
        ).toBeInTheDocument();
    });

    it('sin foto muestra "Subir foto" y ninguna imagen', async () => {
        renderEdit(11);
        await waitForLoaded('Caja de luz');
        expect(preview()).not.toBeInTheDocument();
        expect(
            screen.getByRole('button', { name: /Subir foto/ })
        ).toBeInTheDocument();
        expect(
            screen.queryByRole('button', { name: /Quitar foto/ })
        ).not.toBeInTheDocument();
    });

    it('sube una foto nueva con vista previa y la envía en el FormData', async () => {
        const user = renderEdit(11);
        await waitForLoaded('Caja de luz');

        const file = image('caja.webp', 'image/webp');
        await user.upload(photoInput(), file);

        expect(preview().getAttribute('src')).toMatch(/^blob:/);
        expect(screen.getByText(/Nueva: caja\.webp\./)).toBeInTheDocument();

        await save(user);
        await waitFor(() => expect(api.post).toHaveBeenCalled());
        const body = sentBody();
        expect(body.photo).toBe(file);
        expect(body).not.toHaveProperty('remove_photo');
        expect(body._method).toBe('PUT');
    });

    it('rechaza tipos no permitidos sin enviarlos', async () => {
        const user = renderEdit(11);
        await waitForLoaded('Caja de luz');

        await user.upload(photoInput(), image('logo.svg', 'image/svg+xml'));

        expect(
            screen.getByText('Usa una imagen JPG, PNG o WebP.')
        ).toBeInTheDocument();
        expect(preview()).not.toBeInTheDocument();
        await save(user);
        await waitFor(() => expect(api.post).toHaveBeenCalled());
        expect(sentBody()).not.toHaveProperty('photo');
    });

    it('rechaza fotos de más de 5 MB', async () => {
        const user = renderEdit(11);
        await waitForLoaded('Caja de luz');
        await user.upload(
            photoInput(),
            image('grande.jpg', 'image/jpeg', 5 * 1024 * 1024 + 1)
        );
        expect(
            screen.getByText('La foto no puede pesar más de 5 MB.')
        ).toBeInTheDocument();
    });

    it('quita la foto guardada enviando remove_photo', async () => {
        const user = renderEdit(10);
        await waitForLoaded('Letrero neón');

        await user.click(screen.getByRole('button', { name: /Quitar foto/ }));
        expect(preview()).not.toBeInTheDocument();
        expect(screen.getByText(/Se quitará al guardar\./)).toBeInTheDocument();

        await save(user);
        await waitFor(() => expect(api.post).toHaveBeenCalled());
        expect(sentBody()).toMatchObject({ remove_photo: '1' });
        expect(sentBody()).not.toHaveProperty('photo');
    });

    it('elegir otra foto después de quitarla cancela el "quitar"', async () => {
        const user = renderEdit(10);
        await waitForLoaded('Letrero neón');

        await user.click(screen.getByRole('button', { name: /Quitar foto/ }));
        await user.upload(photoInput(), image('otra.jpg', 'image/jpeg'));
        await save(user);

        await waitFor(() => expect(api.post).toHaveBeenCalled());
        expect(sentBody().photo.name).toBe('otra.jpg');
        expect(sentBody()).not.toHaveProperty('remove_photo');
    });

    it('muestra el error 422 de la foto que manda el backend', async () => {
        api.post.mockRejectedValue(
            httpError(422, {
                errors: { photo: ['La foto debe ser una imagen.'] },
            })
        );
        const user = renderEdit(11);
        await waitForLoaded('Caja de luz');
        await user.upload(photoInput(), image());
        await save(user);

        expect(
            await screen.findByText('La foto debe ser una imagen.')
        ).toBeInTheDocument();
    });

    it('si la URL firmada ya caducó, muestra el ícono en lugar de la imagen rota', async () => {
        renderEdit(10);
        await waitForLoaded('Letrero neón');
        fireEvent.error(preview());
        expect(preview()).not.toBeInTheDocument();
    });
});

describe('Miniaturas en el catálogo', () => {
    it('muestra la foto de los productos que tienen y un ícono en los demás', async () => {
        api.get.mockImplementation(fakeGet(routes));
        renderRoute(<ProductsList />, { path: '/products' });

        const row = (
            await screen.findByRole('link', { name: 'Letrero neón' })
        ).closest('tr');
        const img = row.querySelector('img');
        expect(img).toHaveAttribute('src', products[0].photo_url);
        expect(img).toHaveAttribute('loading', 'lazy');

        const noPhoto = screen
            .getByRole('link', { name: 'Caja de luz' })
            .closest('tr');
        expect(noPhoto.querySelector('img')).toBeNull();
        expect(
            within(noPhoto).getByRole('link', { name: 'Caja de luz' })
        ).toBeInTheDocument();
    });
});

describe('toProductFormData', () => {
    it('convierte null en "" y booleanos en "1"/"0"', () => {
        const fd = toProductFormData({
            name: 'X',
            sku: null,
            is_active: false,
            price: 10,
        });
        expect(formDataToObject(fd)).toEqual({
            name: 'X',
            sku: '',
            is_active: '0',
            price: '10',
        });
    });

    it('la foto nueva tiene prioridad sobre removePhoto', () => {
        const file = image();
        const fd = toProductFormData({}, { photo: file, removePhoto: true });
        expect(fd.get('photo')).toBe(file);
        expect(fd.has('remove_photo')).toBe(false);
    });
});
