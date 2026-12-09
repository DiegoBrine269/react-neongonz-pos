import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fakeGet, renderRoute } from '@/test/utils';
import {
    customers,
    paymentMethods,
    products,
    statuses,
    units,
} from './fixtures';
import NewOrderForm from './NewOrderForm';

const api = vi.hoisted(() => ({
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
}));
vi.mock('@/lib/api', () => ({ api }));

function setup() {
    api.get.mockImplementation(
        fakeGet({
            '/customers': customers,
            '/products': products,
            '/units': units,
            '/order-statuses': statuses,
            '/payment-methods': paymentMethods,
        })
    );
    renderRoute(<NewOrderForm />, { path: '/orders/new' });
    return userEvent.setup();
}

const statusSelect = () => screen.getByLabelText('Estado');
const depositSwitch = () =>
    screen.getByRole('switch', { name: 'Registrar anticipo' });

/** Abre el selector de estado y regresa los nombres de sus opciones. */
async function statusOptions(user) {
    await user.click(statusSelect());
    const options = await screen.findAllByRole('option');
    return options.map((o) => o.textContent);
}

describe('NewOrderForm › estado de la orden', () => {
    beforeEach(() => {
        Object.values(api).forEach((fn) => fn.mockReset());
    });

    it('sin anticipo la orden queda como Pendiente de pago y no se puede cambiar', async () => {
        setup();

        await waitFor(() =>
            expect(statusSelect()).toHaveTextContent('Pendiente de pago')
        );
        expect(statusSelect()).toBeDisabled();
        expect(
            screen.getByText(
                /Sin anticipo, la orden se crea como Pendiente de pago/
            )
        ).toBeInTheDocument();
    });

    it('con anticipo solo permite los estados 2 a 5 y preselecciona el 2', async () => {
        const user = setup();
        await waitFor(() =>
            expect(statusSelect()).toHaveTextContent('Pendiente de pago')
        );

        await user.click(depositSwitch());

        await waitFor(() =>
            expect(statusSelect()).toHaveTextContent('Por confirmar diseño')
        );
        expect(statusSelect()).toBeEnabled();
        expect(await statusOptions(user)).toEqual([
            'Por confirmar diseño',
            'En proceso',
            'Lista para entrega',
            'Finalizada',
        ]);
    });

    it('al quitar el anticipo regresa a Pendiente de pago', async () => {
        const user = setup();
        await waitFor(() =>
            expect(statusSelect()).toHaveTextContent('Pendiente de pago')
        );

        await user.click(depositSwitch());
        await statusOptions(user);
        await user.click(screen.getByRole('option', { name: 'En proceso' }));
        await waitFor(() =>
            expect(statusSelect()).toHaveTextContent('En proceso')
        );

        await user.click(depositSwitch());

        await waitFor(() =>
            expect(statusSelect()).toHaveTextContent('Pendiente de pago')
        );
        expect(statusSelect()).toBeDisabled();
    });
});

/** Elige un producto en la partida 1. */
async function chooseProduct(user, name) {
    await user.click(screen.getByRole('combobox', { name: 'Producto' }));
    await user.click(
        await screen.findByRole('option', { name: new RegExp(name) })
    );
}

describe('NewOrderForm › medidas', () => {
    beforeEach(() => {
        Object.values(api).forEach((fn) => fn.mockReset());
    });

    it('un producto por pieza no pide ancho ni alto', async () => {
        const user = setup();
        await chooseProduct(user, 'Taza');

        expect(screen.queryByLabelText('Ancho')).not.toBeInTheDocument();
        expect(screen.queryByLabelText('Alto')).not.toBeInTheDocument();
        expect(screen.getByLabelText('Precio unitario')).toHaveValue(120);
    });

    it('un producto por medidas pide ancho y alto y cobra por m²', async () => {
        const user = setup();
        await chooseProduct(user, 'Letrero neón');

        expect(screen.getByLabelText('Ancho')).toHaveValue(null);
        expect(screen.getByLabelText('Precio por m²')).toHaveValue(1500);

        await user.type(screen.getByLabelText('Ancho'), '60');
        await user.type(screen.getByLabelText('Alto'), '40');

        // 0.6 × 0.4 × 1 × $1,500 = $360
        expect(
            await screen.findByText('0.24 m² × 1 × $1,500.00 =')
        ).toBeInTheDocument();
        // En la partida y en el resumen
        expect(screen.getAllByText('$360.00').length).toBeGreaterThan(0);
    });

    it('muestra el subtotal redondeado al múltiplo de $5', async () => {
        const user = setup();
        await chooseProduct(user, 'Letrero neón');

        await user.type(screen.getByLabelText('Ancho'), '33');
        await user.type(screen.getByLabelText('Alto'), '33');

        // 0.33 × 0.33 × 1 × $1,500 = $163.35 → $165
        expect(
            await screen.findByText(
                '0.1089 m² × 1 × $1,500.00 = $163.35, redondeado a'
            )
        ).toBeInTheDocument();
        expect(screen.getAllByText('$165.00').length).toBeGreaterThan(0);
        expect(screen.queryByText('$163.35')).not.toBeInTheDocument();
    });

    it('al guardar exige las medidas del producto por medidas', async () => {
        const user = setup();
        await chooseProduct(user, 'Letrero neón');

        await user.click(
            screen.getByRole('button', { name: 'Guardar cotización' })
        );

        expect(
            await screen.findByText(
                'Escribe el ancho: este producto se cotiza por medidas.'
            )
        ).toBeInTheDocument();
        expect(
            screen.getByText(
                'Escribe el alto: este producto se cotiza por medidas.'
            )
        ).toBeInTheDocument();
        expect(api.post).not.toHaveBeenCalled();
    });

    it('al cambiar a un producto por pieza oculta las medidas', async () => {
        const user = setup();
        await chooseProduct(user, 'Letrero neón');
        expect(screen.getByLabelText('Ancho')).toBeInTheDocument();

        await user.clear(screen.getByRole('combobox', { name: 'Producto' }));
        await chooseProduct(user, 'Taza');

        expect(screen.queryByLabelText('Ancho')).not.toBeInTheDocument();
    });
});

describe('NewOrderForm › buscar cliente', () => {
    beforeEach(() => {
        Object.values(api).forEach((fn) => fn.mockReset());
    });

    /** Escribe en el combobox de cliente y regresa los nombres que quedan. */
    async function searchCustomer(user, text) {
        // Con la lista abierta el input queda oculto para getByRole
        const input = screen.getByLabelText('Cliente');
        await user.clear(input);
        await user.type(input, text);
        const options = await screen.findAllByRole('option');
        return options.map((o) => o.textContent);
    }

    it('filtra por teléfono aunque se escriba distinto a como se guardó', async () => {
        const user = setup();

        expect((await searchCustomer(user, '551111')).join()).toMatch(
            /Ana López/
        );
        expect(await searchCustomer(user, '(55) 3333')).toEqual([
            expect.stringMatching(/Luis Pérez/),
        ]);
    });

    it('filtra por nombre en cualquier orden y elige al cliente', async () => {
        const user = setup();

        expect(await searchCustomer(user, 'perez luis')).toEqual([
            expect.stringMatching(/Luis Pérez/),
        ]);
        await user.click(screen.getByRole('option', { name: /Luis Pérez/ }));

        expect(screen.getByRole('combobox', { name: 'Cliente' })).toHaveValue(
            'Luis Pérez'
        );
    });
});
