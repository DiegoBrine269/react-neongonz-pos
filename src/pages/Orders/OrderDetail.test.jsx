import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { matches } from '@/lib/format';
import {
    fakeGet,
    formDataToObject,
    httpError,
    pickDate,
    renderRoute,
} from '@/test/utils';
import {
    catalog,
    delivery,
    detail,
    paymentMethods,
    stations,
    statuses,
} from './fixtures';
import { statuses as statusCatalog } from '@/pages/Sales/fixtures';
import OrderDetail from './OrderDetail';

const api = vi.hoisted(() => ({
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
}));
vi.mock('@/lib/api', () => ({ api }));

function setup(
    order = detail(),
    { url = '/sales/history/12', routes = {} } = {}
) {
    api.get.mockImplementation(
        fakeGet({
            ...(order && { '/orders/12': order }),
            '/order-statuses': statuses,
            '/payment-methods': paymentMethods,
            '/products': catalog,
            // Búsqueda del servidor por nombre
            '/stations': ({ search }) =>
                stations.filter((s) => matches(search, s.name)),
            '/orders/12/invoice': new Blob(['%PDF-1.7'], {
                type: 'application/pdf',
            }),
            ...routes,
        })
    );
    renderRoute(<OrderDetail />, { path: '/sales/history/:id', url });
    return userEvent.setup();
}

const summary = () => screen.getByText('Resumen').closest('[data-slot="card"]');
const deliveryCard = () =>
    screen.getByText('Entrega').closest('[data-slot="card"]');
const paymentsCard = () =>
    screen.getByText('Pagos').closest('[data-slot="card"]');

/** Nombres de los archivos que se mandaron descargar (clic en <a download>). */
let downloads = [];

describe('OrderDetail', () => {
    beforeEach(() => {
        Object.values(api).forEach((fn) => fn.mockReset());
        downloads = [];
        // jsdom no navega: se registra el archivo en vez de descargarlo
        vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(
            function () {
                if (this.download) downloads.push(this.download);
            }
        );
    });

    describe('PDF', () => {
        it('descarga el PDF de la cotización', async () => {
            const user = setup();
            await screen.findByText('Letrero neón');

            await user.click(
                screen.getByRole('button', { name: /Descargar PDF/ })
            );

            await waitFor(() =>
                expect(downloads).toEqual(['cotizacion-12.pdf'])
            );
            expect(api.get).toHaveBeenCalledWith('/orders/12/invoice', {
                responseType: 'blob',
            });
        });

        it('avisa si no se pudo descargar', async () => {
            const user = setup();
            await screen.findByText('Letrero neón');
            api.get.mockRejectedValueOnce(httpError(500));

            await user.click(
                screen.getByRole('button', { name: /Descargar PDF/ })
            );

            expect(
                await screen.findByText('No se pudo descargar el PDF.')
            ).toBeInTheDocument();
            expect(downloads).toEqual([]);
        });
    });

    it('muestra cliente, partidas y el resumen de pagos', async () => {
        setup();

        await screen.findByText('Letrero neón');
        expect(screen.getByText('Cotización #12')).toBeInTheDocument();
        // Fecha en el encabezado y en el pago del mismo día
        expect(screen.getAllByText('1 dic 2026')).toHaveLength(2);

        // Cliente con enlace a su ficha
        expect(screen.getByRole('link', { name: 'Ana López' })).toHaveAttribute(
            'href',
            '/customers/1/edit'
        );

        // Partida por m² y partida por pieza
        const neon = screen.getByText('Letrero neón').closest('tr');
        expect(within(neon).getByText('60 × 40 cm')).toBeInTheDocument();
        expect(within(neon).getByText('/m²')).toBeInTheDocument();
        expect(within(neon).getByText('$720.00')).toBeInTheDocument();
        expect(within(neon).getByText('Rosa neón')).toBeInTheDocument();
        expect(
            within(neon).getByRole('link', { name: /Archivo de arte/ })
        ).toHaveAttribute('href', 'http://localhost/storage/artworks/a.pdf');

        const service = screen.getByText('Instalación').closest('tr');
        expect(within(service).getByText('—')).toBeInTheDocument();

        // Resumen: total 1000, pagado 400, saldo 600, 40%
        const s = within(summary());
        expect(s.getByText('$1,000.00')).toBeInTheDocument();
        expect(s.getByText('$400.00')).toBeInTheDocument();
        expect(s.getByText('$600.00')).toBeInTheDocument();
        expect(s.getByRole('progressbar')).toHaveAttribute(
            'aria-valuenow',
            '40'
        );
    });

    it('lista los pagos con la etiqueta del método', async () => {
        setup();
        const row = (await screen.findByText('Recibo 1')).closest('tr');
        expect(await within(row).findByText('Efectivo')).toBeInTheDocument();
        expect(within(row).getByText('$400.00')).toBeInTheDocument();
        expect(within(row).getByText('1 dic 2026')).toBeInTheDocument();
    });

    it('muestra "no encontrada" con 404', async () => {
        setup(null, { url: '/sales/history/999' });
        expect(
            await screen.findByText('Cotización no encontrada')
        ).toBeInTheDocument();
        expect(
            screen.getByRole('link', { name: 'Ver historial' })
        ).toHaveAttribute('href', '/sales/history');
    });

    it('marca la cotización como pagada y desactiva "Registrar pago"', async () => {
        setup(detail({ paid: '1000.00' }));
        await screen.findByText('Letrero neón'); // espera a que cargue el detalle
        expect(within(summary()).getByText('Pagada')).toBeInTheDocument();
        expect(
            within(paymentsCard()).getByRole('button', {
                name: /Registrar pago/,
            })
        ).toBeDisabled();
    });

    it('registra un pago con el saldo prellenado', async () => {
        api.post.mockResolvedValue({ data: { id: 51 } });
        const user = setup();
        await screen.findByText('Letrero neón'); // espera a que cargue el detalle

        await user.click(
            screen.getByRole('button', { name: /Registrar pago/ })
        );
        const dialog = await screen.findByRole('dialog');
        expect(
            within(dialog).getByText('Saldo disponible: $600.00')
        ).toBeInTheDocument();
        expect(within(dialog).getByLabelText('Monto')).toHaveValue(600);

        const amount = within(dialog).getByLabelText('Monto');
        await user.clear(amount);
        await user.type(amount, '250.50');
        await user.type(within(dialog).getByLabelText('Referencia'), 'SPEI 77');
        await user.click(
            within(dialog).getByRole('button', { name: 'Registrar pago' })
        );

        await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
        expect(api.post).toHaveBeenCalledWith('/orders/12/payments', {
            amount: 250.5,
            payment_date: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
            method: 'efectivo',
            reference: 'SPEI 77',
            notes: null,
        });
        expect(await screen.findByText('Pago registrado.')).toBeInTheDocument();
        await waitFor(() =>
            expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
        );
    });

    it('no deja pagar más que el saldo', async () => {
        const user = setup();
        await screen.findByText('Letrero neón'); // espera a que cargue el detalle

        await user.click(
            screen.getByRole('button', { name: /Registrar pago/ })
        );
        const dialog = await screen.findByRole('dialog');
        const amount = within(dialog).getByLabelText('Monto');
        await user.clear(amount);
        await user.type(amount, '600.01');
        await user.click(
            within(dialog).getByRole('button', { name: 'Registrar pago' })
        );

        expect(
            await within(dialog).findByText(
                'El monto supera el saldo pendiente de $600.00.'
            )
        ).toBeInTheDocument();
        expect(api.post).not.toHaveBeenCalled();
    });

    it('al editar, el saldo disponible incluye el propio pago', async () => {
        api.put.mockResolvedValue({ data: {} });
        const user = setup();
        await screen.findByText('Recibo 1');

        await user.click(
            screen.getByRole('button', { name: /Acciones de pago/ })
        );
        await user.click(
            await screen.findByRole('menuitem', { name: /Editar/ })
        );

        const dialog = await screen.findByRole('dialog');
        // saldo 600 + este pago 400
        expect(
            within(dialog).getByText('Saldo disponible: $1,000.00')
        ).toBeInTheDocument();
        expect(within(dialog).getByLabelText('Monto')).toHaveValue(400);

        await user.click(
            within(dialog).getByRole('button', { name: 'Liquidar' })
        );
        await user.click(
            within(dialog).getByRole('button', { name: 'Guardar cambios' })
        );

        await waitFor(() =>
            expect(api.put).toHaveBeenCalledWith(
                '/payments/50',
                expect.objectContaining({ amount: 1000, reference: 'Recibo 1' })
            )
        );
    });

    it('muestra los errores 422 del servidor en el diálogo', async () => {
        api.post.mockRejectedValue(
            httpError(422, {
                errors: {
                    amount: ['El monto supera el saldo pendiente de $10.00.'],
                },
            })
        );
        const user = setup();
        await screen.findByText('Letrero neón'); // espera a que cargue el detalle

        await user.click(
            screen.getByRole('button', { name: /Registrar pago/ })
        );
        const dialog = await screen.findByRole('dialog');
        await user.click(
            within(dialog).getByRole('button', { name: 'Registrar pago' })
        );

        expect(
            await within(dialog).findByText(
                'El monto supera el saldo pendiente de $10.00.'
            )
        ).toBeInTheDocument();
    });

    it('elimina un pago tras confirmar', async () => {
        api.delete.mockResolvedValue({});
        const user = setup();
        await screen.findByText('Recibo 1');

        await user.click(
            screen.getByRole('button', { name: /Acciones de pago/ })
        );
        await user.click(
            await screen.findByRole('menuitem', { name: /Eliminar/ })
        );

        const confirm = await screen.findByRole('alertdialog');
        expect(
            within(confirm).getByText('¿Eliminar el pago de $400.00?')
        ).toBeInTheDocument();
        await user.click(
            within(confirm).getByRole('button', { name: 'Eliminar' })
        );

        await waitFor(() =>
            expect(api.delete).toHaveBeenCalledWith('/payments/50')
        );
        expect(await screen.findByText('Pago eliminado.')).toBeInTheDocument();
    });

    it('cambia el estado de la cotización', async () => {
        api.patch.mockResolvedValue({
            data: detail({ order_status_id: 2, status: statuses[1] }),
        });
        const user = setup();
        await screen.findByText('Letrero neón'); // espera a que cargue el detalle

        await user.click(screen.getByLabelText('Estado'));
        await user.click(
            await screen.findByRole('option', { name: 'Para entrega' })
        );

        await waitFor(() =>
            expect(api.patch).toHaveBeenCalledWith('/orders/12', {
                order_status_id: 2,
            })
        );
        expect(
            await screen.findByText('Estado cambiado a “Para entrega”.')
        ).toBeInTheDocument();
    });

    describe('entrega', () => {
        const openDialog = async (user, name) => {
            await user.click(screen.getByRole('button', { name }));
            return screen.findByRole('dialog');
        };
        const setDatetime = (user, dialog, value) =>
            pickDate(
                user,
                within(dialog).getByLabelText('Fecha y hora'),
                value.slice(0, 10),
                value.slice(11, 16)
            );

        it('muestra la estación, el sistema, la línea y la hora', async () => {
            setup(detail({ delivery: delivery() }));
            await screen.findByText('Letrero neón');

            const card = within(deliveryCard());
            expect(card.getByText('Zócalo')).toBeInTheDocument();
            expect(card.getByText(/Metro/)).toBeInTheDocument();
            expect(card.getByText('Línea 2')).toBeInTheDocument();
            expect(card.getByText('5 dic 2026, 15:30 h')).toBeInTheDocument();
        });

        it('programa una entrega buscando la estación en el servidor', async () => {
            api.patch.mockResolvedValue({
                data: detail({ delivery: delivery() }),
            });
            const user = setup(detail({ delivery: null }));
            await screen.findByText('Letrero neón');
            expect(
                within(deliveryCard()).getByText('Sin entrega programada')
            ).toBeInTheDocument();

            const dialog = await openDialog(user, /Programar entrega/);
            await user.type(within(dialog).getByLabelText('Estación'), 'zoc');
            await waitFor(() =>
                expect(api.get).toHaveBeenCalledWith('/stations', {
                    params: { search: 'zoc' },
                })
            );
            await user.click(
                await screen.findByRole('option', { name: /Zócalo/ })
            );
            // Debajo dice a qué sistema y línea pertenece
            expect(within(dialog).getByText('Línea 2')).toBeInTheDocument();

            await setDatetime(user, dialog, '2026-12-05T15:30');
            await user.click(
                within(dialog).getByRole('button', {
                    name: 'Programar entrega',
                })
            );

            await waitFor(() =>
                expect(api.patch).toHaveBeenCalledWith('/orders/12', {
                    delivery: {
                        station_id: 7,
                        delivery_datetime: '2026-12-05 15:30',
                    },
                })
            );
            expect(
                await screen.findByText('Entrega programada.')
            ).toBeInTheDocument();
            await waitFor(() =>
                expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
            );
            // Editar la cotización descarga el PDF actualizado
            await waitFor(() =>
                expect(downloads).toEqual(['cotizacion-12.pdf'])
            );
        });

        it('exige estación y hora, y que no sea antes de la cotización', async () => {
            const user = setup(detail({ delivery: null }));
            await screen.findByText('Letrero neón');

            const dialog = await openDialog(user, /Programar entrega/);
            const submit = within(dialog).getByRole('button', {
                name: 'Programar entrega',
            });

            await user.click(submit);
            expect(
                await within(dialog).findByText('Elige la estación de entrega.')
            ).toBeInTheDocument();
            expect(
                within(dialog).getByText('Elige la fecha y hora de entrega.')
            ).toBeInTheDocument();

            // La cotización es del 1 dic 2026: el calendario no deja elegir antes
            await user.click(within(dialog).getByLabelText('Fecha y hora'));
            const calendar = await screen.findByRole('grid');
            expect(
                within(calendar).getByRole('button', {
                    name: /, 30 de noviembre de 2026/,
                })
            ).toBeDisabled();
            expect(
                within(calendar).getByRole('button', {
                    name: /, 1 de diciembre de 2026/,
                })
            ).toBeEnabled();
            expect(api.patch).not.toHaveBeenCalled();
        });

        it('cambia la entrega con los datos actuales prellenados', async () => {
            api.patch.mockResolvedValue({
                data: detail({ delivery: delivery() }),
            });
            const user = setup(detail({ delivery: delivery() }));
            await screen.findByText('Letrero neón');

            const dialog = await openDialog(user, /Cambiar/);
            expect(within(dialog).getByLabelText('Estación')).toHaveValue(
                'Zócalo'
            );
            expect(
                within(dialog).getByLabelText('Fecha y hora')
            ).toHaveTextContent('5 dic 2026, 15:30 h');

            await setDatetime(user, dialog, '2026-12-06T10:00');
            await user.click(
                within(dialog).getByRole('button', { name: 'Guardar cambios' })
            );

            await waitFor(() =>
                expect(api.patch).toHaveBeenCalledWith('/orders/12', {
                    delivery: {
                        station_id: 7,
                        delivery_datetime: '2026-12-06 10:00',
                    },
                })
            );
            expect(
                await screen.findByText('Entrega actualizada.')
            ).toBeInTheDocument();
        });

        it('muestra en el diálogo los errores 422 del servidor', async () => {
            api.patch.mockRejectedValue(
                httpError(422, {
                    errors: {
                        'delivery.station_id': ['La estación no existe.'],
                    },
                })
            );
            const user = setup(detail({ delivery: delivery() }));
            await screen.findByText('Letrero neón');

            const dialog = await openDialog(user, /Cambiar/);
            await user.click(
                within(dialog).getByRole('button', { name: 'Guardar cambios' })
            );

            expect(
                await within(dialog).findByText('La estación no existe.')
            ).toBeInTheDocument();
        });

        it('quita la entrega tras confirmar', async () => {
            api.patch.mockResolvedValue({ data: detail({ delivery: null }) });
            const user = setup(detail({ delivery: delivery() }));
            await screen.findByText('Letrero neón');

            await user.click(
                screen.getByRole('button', { name: 'Quitar entrega' })
            );
            const confirm = await screen.findByRole('alertdialog');
            expect(
                within(confirm).getByText('Zócalo, 5 dic 2026, 15:30 h.')
            ).toBeInTheDocument();
            await user.click(
                within(confirm).getByRole('button', { name: 'Quitar' })
            );

            await waitFor(() =>
                expect(api.patch).toHaveBeenCalledWith('/orders/12', {
                    delivery: null,
                })
            );
            expect(
                await screen.findByText('Entrega quitada.')
            ).toBeInTheDocument();
        });

        describe('cuota de entrega', () => {
            // Productos $300 + cuota $25
            const withFee = (overrides = {}) =>
                detail({
                    total: '325.00',
                    paid: '0.00',
                    delivery_fee: '25.00',
                    delivery: delivery(),
                    ...overrides,
                });

            it('desglosa productos y cuota en el resumen', async () => {
                setup(withFee());
                await screen.findByText('Letrero neón');

                const s = within(summary());
                expect(s.getByText('Productos').nextSibling).toHaveTextContent(
                    '$300.00'
                );
                expect(
                    s.getByText('Cuota de entrega').nextSibling
                ).toHaveTextContent('$25.00');
                expect(s.getByText('Total').nextSibling).toHaveTextContent(
                    '$325.00'
                );
                expect(
                    within(deliveryCard()).getByText('Cuota de entrega: $25.00')
                ).toBeInTheDocument();
            });

            it('sin cuota no muestra el desglose', async () => {
                setup(detail({ delivery_fee: '0.00', delivery: delivery() }));
                await screen.findByText('Letrero neón');

                expect(
                    within(summary()).queryByText('Cuota de entrega')
                ).not.toBeInTheDocument();
                expect(
                    within(deliveryCard()).queryByText(/Cuota de entrega/)
                ).not.toBeInTheDocument();
            });

            it('avisa de la cuota al programar la entrega', async () => {
                api.patch.mockResolvedValue({ data: withFee() });
                const user = setup(
                    detail({
                        total: '300.00',
                        delivery_fee: '0.00',
                        delivery: null,
                    })
                );
                await screen.findByText('Letrero neón');

                const dialog = await openDialog(user, /Programar entrega/);
                expect(
                    within(dialog).getByText(
                        /menos de \$500\.00 pagan \$25\.00 de cuota de entrega/
                    )
                ).toBeInTheDocument();

                await user.type(
                    within(dialog).getByLabelText('Estación'),
                    'zoc'
                );
                await user.click(
                    await screen.findByRole('option', { name: /Zócalo/ })
                );
                await setDatetime(user, dialog, '2026-12-05T15:30');
                await user.click(
                    within(dialog).getByRole('button', {
                        name: 'Programar entrega',
                    })
                );

                expect(
                    await screen.findByText(
                        'Entrega programada. Se agregó la cuota de entrega de $25.00.'
                    )
                ).toBeInTheDocument();
            });

            it('al quitar la entrega avisa que también se quita la cuota', async () => {
                api.patch.mockResolvedValue({
                    data: detail({ delivery: null }),
                });
                const user = setup(withFee());
                await screen.findByText('Letrero neón');

                await user.click(
                    screen.getByRole('button', { name: 'Quitar entrega' })
                );
                const confirm = await screen.findByRole('alertdialog');
                expect(
                    within(confirm).getByText(
                        'Zócalo, 5 dic 2026, 15:30 h. También se quitará la cuota de entrega de $25.00.'
                    )
                ).toBeInTheDocument();
                await user.click(
                    within(confirm).getByRole('button', { name: 'Quitar' })
                );

                expect(
                    await screen.findByText(
                        'Entrega quitada. Se quitó la cuota de entrega de $25.00.'
                    )
                ).toBeInTheDocument();
            });

            it('muestra el error si el total quedaría por debajo de lo pagado', async () => {
                const message =
                    'El nuevo total ($300.00) es menor que lo ya pagado ($325.00). Ajusta o elimina pagos primero.';
                api.patch.mockRejectedValue(
                    httpError(422, { message, errors: { total: [message] } })
                );
                const user = setup(withFee({ paid: '325.00' }));
                await screen.findByText('Letrero neón');

                await user.click(
                    screen.getByRole('button', { name: 'Quitar entrega' })
                );
                const confirm = await screen.findByRole('alertdialog');
                await user.click(
                    within(confirm).getByRole('button', { name: 'Quitar' })
                );

                expect(await screen.findByText(message)).toBeInTheDocument();
            });
        });
    });
});

describe('OrderDetail › agregar y quitar productos', () => {
    beforeEach(() => {
        Object.values(api).forEach((fn) => fn.mockReset());
    });

    /** URL y cuerpo (FormData → objeto) del último api.post. */
    const sent = () => {
        const [url, body] = api.post.mock.calls.at(-1);
        return { url, body: formDataToObject(body) };
    };

    // Las partidas guardadas se reenvían igual para conservarlas
    const savedItems = {
        'items[0][id]': '100',
        'items[0][product_id]': '5',
        'items[0][quantity]': '2',
        'items[0][width]': '60',
        'items[0][height]': '40',
        'items[0][unit_price]': '1500',
        'items[0][notes]': 'Rosa neón',
        'items[1][id]': '101',
        'items[1][product_id]': '6',
        'items[1][quantity]': '1',
        'items[1][width]': '0',
        'items[1][height]': '0',
        'items[1][unit_price]': '280',
    };

    async function openAddDialog(user) {
        await screen.findByText('Letrero neón');
        await user.click(
            screen.getByRole('button', { name: 'Agregar producto' })
        );
        return screen.findByRole('dialog');
    }

    async function chooseProduct(user, name) {
        await user.click(screen.getByRole('combobox', { name: 'Producto' }));
        await user.click(
            await screen.findByRole('option', { name: new RegExp(name) })
        );
    }

    it('agrega un producto por pieza conservando las partidas actuales', async () => {
        api.post.mockResolvedValue({ data: detail({ total: '1240.00' }) });
        const user = setup();
        const dialog = await openAddDialog(user);

        await chooseProduct(user, 'Taza');
        // Sin medidas y con el precio del catálogo
        expect(within(dialog).queryByLabelText('Ancho (cm)')).toBeNull();
        expect(within(dialog).getByLabelText('Precio unitario')).toHaveValue(
            120
        );
        const quantity = within(dialog).getByLabelText('Cantidad');
        await user.clear(quantity);
        await user.type(quantity, '2');
        expect(within(dialog).getByText('$240.00')).toBeInTheDocument();
        await user.type(within(dialog).getByLabelText('Notas'), 'Blancas');
        await user.click(
            within(dialog).getByRole('button', { name: 'Agregar' })
        );

        await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
        expect(sent()).toEqual({
            url: '/orders/12',
            body: {
                _method: 'PATCH',
                ...savedItems,
                'items[2][product_id]': '7',
                'items[2][quantity]': '2',
                'items[2][unit_price]': '120',
                'items[2][notes]': 'Blancas',
            },
        });
        expect(
            await screen.findByText('Se agregó Taza. Nuevo total: $1,240.00.')
        ).toBeInTheDocument();
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('muestra el subtotal de la partida nueva redondeado al múltiplo de $5', async () => {
        const user = setup();
        const dialog = await openAddDialog(user);

        await chooseProduct(user, 'Taza');
        const price = within(dialog).getByLabelText('Precio unitario');
        await user.clear(price);
        await user.type(price, '76');
        const quantity = within(dialog).getByLabelText('Cantidad');
        await user.clear(quantity);
        await user.type(quantity, '2');

        // 2 × $76 = $152 → $155
        expect(within(dialog).getByText('$155.00')).toBeInTheDocument();
        expect(dialog).toHaveTextContent(
            '($152.00, redondeado al múltiplo de $5)'
        );
    });

    it('no ofrece productos desactivados', async () => {
        const user = setup();
        await openAddDialog(user);

        await user.click(screen.getByRole('combobox', { name: 'Producto' }));
        await screen.findByRole('option', { name: /Taza/ });
        expect(
            screen.queryByRole('option', { name: /Descontinuado/ })
        ).not.toBeInTheDocument();
    });

    it('un producto por medidas pide ancho y alto y manda el archivo de arte', async () => {
        api.post.mockResolvedValue({ data: detail({ total: '1360.00' }) });
        const user = setup();
        const dialog = await openAddDialog(user);

        await chooseProduct(user, 'Letrero neón');
        expect(within(dialog).getByLabelText('Precio por m²')).toHaveValue(
            1500
        );

        // Sin medidas no se guarda
        await user.click(
            within(dialog).getByRole('button', { name: 'Agregar' })
        );
        expect(
            await within(dialog).findByText(
                'Escribe el ancho: este producto se cotiza por medidas.'
            )
        ).toBeInTheDocument();
        expect(api.post).not.toHaveBeenCalled();

        await user.type(within(dialog).getByLabelText('Ancho (cm)'), '80');
        await user.type(within(dialog).getByLabelText('Alto (cm)'), '50');
        // 0.8 × 0.5 × 1 × $1,500 = $600
        expect(within(dialog).getByText('$600.00')).toBeInTheDocument();
        const file = new File(['arte'], 'arte.png', { type: 'image/png' });
        await user.upload(
            within(dialog).getByLabelText('Archivo de arte'),
            file
        );
        await user.click(
            within(dialog).getByRole('button', { name: 'Agregar' })
        );

        await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
        expect(sent().body).toMatchObject({
            'items[2][product_id]': '5',
            'items[2][width]': '80',
            'items[2][height]': '50',
            'items[2][quantity]': '1',
            'items[2][unit_price]': '1500',
        });
        expect(sent().body['items[2][artwork_file]']).toBeInstanceOf(File);
    });

    it('muestra en el diálogo los errores 422 de la partida nueva y en un toast los generales', async () => {
        const total =
            'El total ($100,000,000.00) supera el máximo de $99,999,999.99. Divide la cotización en varias.';
        api.post.mockRejectedValue(
            httpError(422, {
                message: 'Datos inválidos',
                errors: {
                    'items.2.unit_price': ['El precio no es válido.'],
                    total: [total],
                },
            })
        );
        const user = setup();
        const dialog = await openAddDialog(user);
        await chooseProduct(user, 'Taza');
        await user.click(
            within(dialog).getByRole('button', { name: 'Agregar' })
        );

        expect(
            await within(dialog).findByText('El precio no es válido.')
        ).toBeInTheDocument();
        expect(await screen.findByText(total)).toBeInTheDocument();
    });

    it('quita un producto tras confirmar', async () => {
        api.post.mockResolvedValue({
            data: detail({ total: '280.00', items: [detail().items[1]] }),
        });
        const user = setup();
        await screen.findByText('Letrero neón');

        await user.click(
            screen.getByRole('button', { name: 'Quitar Letrero neón' })
        );
        const confirm = await screen.findByRole('alertdialog');
        expect(
            within(confirm).getByText('¿Quitar Letrero neón?')
        ).toBeInTheDocument();
        expect(
            within(confirm).getByText(/Se descontará su subtotal de \$720\.00/)
        ).toBeInTheDocument();
        await user.click(
            within(confirm).getByRole('button', { name: 'Quitar' })
        );

        await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
        // Solo se reenvía la partida que se queda
        expect(sent()).toEqual({
            url: '/orders/12',
            body: {
                _method: 'PATCH',
                'items[0][id]': '101',
                'items[0][product_id]': '6',
                'items[0][quantity]': '1',
                'items[0][width]': '0',
                'items[0][height]': '0',
                'items[0][unit_price]': '280',
            },
        });
        expect(
            await screen.findByText(
                'Se quitó Letrero neón. Nuevo total: $280.00.'
            )
        ).toBeInTheDocument();
    });

    it('no deja quitar el único producto', async () => {
        setup(detail({ items: [detail().items[0]] }));
        await screen.findByText('Letrero neón');

        expect(
            screen.getByRole('button', { name: 'Quitar Letrero neón' })
        ).toBeDisabled();
    });

    it('si el total quedaría por debajo de lo pagado, muestra el error', async () => {
        const message =
            'El nuevo total ($280.00) es menor que lo ya pagado ($400.00). Ajusta o elimina pagos primero.';
        api.post.mockRejectedValue(
            httpError(422, { message, errors: { total: [message] } })
        );
        const user = setup();
        await screen.findByText('Letrero neón');

        await user.click(
            screen.getByRole('button', { name: 'Quitar Letrero neón' })
        );
        const confirm = await screen.findByRole('alertdialog');
        await user.click(
            within(confirm).getByRole('button', { name: 'Quitar' })
        );

        expect(await screen.findByText(message)).toBeInTheDocument();
    });
});

describe('OrderDetail › estado al liquidar', () => {
    beforeEach(() => {
        Object.values(api).forEach((fn) => fn.mockReset());
    });

    // Catálogo real: 1 Pendiente de pago … 6 Cancelada. Saldo: $600.
    const setupCatalog = (order = detail()) =>
        setup(order, { routes: { '/order-statuses': statusCatalog } });

    async function pay(user, amount) {
        await screen.findByText('Letrero neón');
        await user.click(
            screen.getByRole('button', { name: /Registrar pago/ })
        );
        const dialog = await screen.findByRole('dialog');
        if (amount != null) {
            const input = within(dialog).getByLabelText('Monto');
            await user.clear(input);
            await user.type(input, String(amount));
        }
        await user.click(
            within(dialog).getByRole('button', { name: 'Registrar pago' })
        );
    }

    it('al liquidar pregunta el estado entre 2 y 5 y lo guarda', async () => {
        api.post.mockResolvedValue({ data: { id: 51 } });
        api.patch.mockResolvedValue({
            data: detail({ order_status_id: 5, status: statusCatalog[4] }),
        });
        const user = setupCatalog();

        await pay(user); // el monto prellenado es el saldo completo

        const dialog = await screen.findByRole('dialog', {
            name: 'Orden liquidada',
        });
        expect(
            within(dialog).getByText(
                'La orden #12 quedó pagada. ¿En qué estado queda?'
            )
        ).toBeInTheDocument();
        // Estaba en "Pendiente de pago": se propone "Por confirmar diseño"
        const select = within(dialog).getByLabelText('Estado');
        expect(select).toHaveTextContent('Por confirmar diseño');

        await user.click(select);
        const options = await screen.findAllByRole('option');
        expect(options.map((o) => o.textContent)).toEqual([
            'Por confirmar diseño',
            'En proceso',
            'Lista para entrega',
            'Finalizada',
        ]);
        await user.click(screen.getByRole('option', { name: 'Finalizada' }));
        await user.click(
            within(dialog).getByRole('button', { name: 'Guardar estado' })
        );

        await waitFor(() =>
            expect(api.patch).toHaveBeenCalledWith('/orders/12', {
                order_status_id: 5,
            })
        );
        expect(
            await screen.findByText('Estado cambiado a “Finalizada”.')
        ).toBeInTheDocument();
        await waitFor(() =>
            expect(
                screen.queryByRole('dialog', { name: 'Orden liquidada' })
            ).not.toBeInTheDocument()
        );
    });

    it('propone el estado actual si ya es uno de los permitidos', async () => {
        api.post.mockResolvedValue({ data: { id: 51 } });
        const user = setupCatalog(
            detail({ order_status_id: 3, status: statusCatalog[2] })
        );

        await pay(user);

        const dialog = await screen.findByRole('dialog', {
            name: 'Orden liquidada',
        });
        expect(within(dialog).getByLabelText('Estado')).toHaveTextContent(
            'En proceso'
        );
    });

    it('con "Cancelar" deja el estado como está', async () => {
        api.post.mockResolvedValue({ data: { id: 51 } });
        const user = setupCatalog();

        await pay(user);
        const dialog = await screen.findByRole('dialog', {
            name: 'Orden liquidada',
        });
        await user.click(
            within(dialog).getByRole('button', { name: 'Cancelar' })
        );

        await waitFor(() =>
            expect(
                screen.queryByRole('dialog', { name: 'Orden liquidada' })
            ).not.toBeInTheDocument()
        );
        expect(api.patch).not.toHaveBeenCalled();
    });

    it('un pago parcial no pregunta el estado', async () => {
        api.post.mockResolvedValue({ data: { id: 51 } });
        const user = setupCatalog();

        await pay(user, 100);

        await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
        expect(await screen.findAllByText('Pago registrado.')).not.toHaveLength(
            0
        );
        expect(
            screen.queryByRole('dialog', { name: 'Orden liquidada' })
        ).not.toBeInTheDocument();
    });

    it('también pregunta si al editar un pago se liquida la orden', async () => {
        api.put.mockResolvedValue({ data: { id: 50 } });
        const user = setupCatalog();
        await screen.findByText('Recibo 1');

        await user.click(
            screen.getByRole('button', { name: /Acciones de pago/ })
        );
        await user.click(
            await screen.findByRole('menuitem', { name: /Editar/ })
        );
        const dialog = await screen.findByRole('dialog');
        await user.click(
            within(dialog).getByRole('button', { name: 'Liquidar' })
        );
        await user.click(
            within(dialog).getByRole('button', { name: 'Guardar cambios' })
        );

        expect(
            await screen.findByRole('dialog', { name: 'Orden liquidada' })
        ).toBeInTheDocument();
    });

    describe('selector de estado del resumen', () => {
        async function openStatus(user) {
            await screen.findByText('Letrero neón');
            await user.click(screen.getByLabelText('Estado'));
            return screen.findByRole('option', { name: 'Pendiente de pago' });
        }

        it('si la orden está pagada no deja regresar a Pendiente de pago', async () => {
            const user = setupCatalog(
                detail({ paid: '1000.00', order_status_id: 1 })
            );

            const pending = await openStatus(user);

            expect(pending).toHaveAttribute('aria-disabled', 'true');
            expect(
                screen.getByText('Ya está pagada: elige otro estado.')
            ).toBeInTheDocument();
            await user.click(pending);
            expect(api.patch).not.toHaveBeenCalled();
        });

        it('con saldo pendiente sí se puede elegir', async () => {
            const user = setupCatalog(
                detail({ paid: '400.00', order_status_id: 2 })
            );

            const pending = await openStatus(user);

            expect(pending).not.toHaveAttribute('aria-disabled', 'true');
            expect(
                screen.queryByText('Ya está pagada: elige otro estado.')
            ).not.toBeInTheDocument();
        });
    });
});

describe('OrderDetail › editar productos', () => {
    beforeEach(() => {
        Object.values(api).forEach((fn) => fn.mockReset());
    });

    const sent = () => {
        const [url, body] = api.post.mock.calls.at(-1);
        return { url, body: formDataToObject(body) };
    };

    // Partida 0 (Letrero neón, por m²) tal como se reenvía para conservarla
    const savedLetrero = {
        'items[0][id]': '100',
        'items[0][product_id]': '5',
        'items[0][quantity]': '2',
        'items[0][width]': '60',
        'items[0][height]': '40',
        'items[0][unit_price]': '1500',
        'items[0][notes]': 'Rosa neón',
    };

    async function openEdit(user, name) {
        await screen.findByText('Letrero neón');
        await user.click(
            screen.getByRole('button', { name: `Editar ${name}` })
        );
        return screen.findByRole('dialog');
    }

    it('abre con los valores guardados de la partida', async () => {
        const user = setup();
        const dialog = await openEdit(user, 'Letrero neón');

        expect(dialog).toHaveTextContent('Editar producto');
        expect(
            within(dialog).getByRole('combobox', { name: 'Producto' })
        ).toHaveValue('Letrero neón');
        expect(within(dialog).getByLabelText('Ancho (cm)')).toHaveValue(60);
        expect(within(dialog).getByLabelText('Alto (cm)')).toHaveValue(40);
        expect(within(dialog).getByLabelText('Cantidad')).toHaveValue(2);
        expect(within(dialog).getByLabelText('Precio por m²')).toHaveValue(
            1500
        );
        expect(within(dialog).getByLabelText('Notas')).toHaveValue('Rosa neón');
        expect(dialog).toHaveTextContent(
            'Ya tiene un archivo de arte: sube otro solo si quieres reemplazarlo.'
        );
        // 0.6 × 0.4 × 2 × $1,500 = $720
        expect(within(dialog).getByText('$720.00')).toBeInTheDocument();
    });

    it('cambia la cantidad y manda la partida con su id, sin tocar las demás', async () => {
        api.post.mockResolvedValue({ data: detail({ total: '1560.00' }) });
        const user = setup();
        const dialog = await openEdit(user, 'Instalación');

        expect(within(dialog).queryByLabelText('Ancho (cm)')).toBeNull();
        const quantity = within(dialog).getByLabelText('Cantidad');
        await user.clear(quantity);
        await user.type(quantity, '3');
        expect(within(dialog).getByText('$840.00')).toBeInTheDocument();
        await user.click(
            within(dialog).getByRole('button', { name: 'Guardar cambios' })
        );

        await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
        expect(sent()).toEqual({
            url: '/orders/12',
            body: {
                _method: 'PATCH',
                ...savedLetrero,
                'items[1][id]': '101',
                'items[1][product_id]': '6',
                'items[1][quantity]': '3',
                'items[1][unit_price]': '280',
            },
        });
        expect(
            await screen.findByText(
                'Se actualizó Instalación. Nuevo total: $1,560.00.'
            )
        ).toBeInTheDocument();
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('cambia medidas y notas de una partida por m² (conserva su archivo de arte)', async () => {
        api.post.mockResolvedValue({ data: detail() });
        const user = setup();
        const dialog = await openEdit(user, 'Letrero neón');

        const width = within(dialog).getByLabelText('Ancho (cm)');
        await user.clear(width);
        await user.type(width, '80');
        const notes = within(dialog).getByLabelText('Notas');
        await user.clear(notes);
        await user.type(notes, 'Azul');
        // 0.8 × 0.4 × 2 × $1,500 = $960
        expect(within(dialog).getByText('$960.00')).toBeInTheDocument();
        await user.click(
            within(dialog).getByRole('button', { name: 'Guardar cambios' })
        );

        await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
        expect(sent().body).toEqual({
            _method: 'PATCH',
            ...savedLetrero,
            'items[0][width]': '80',
            'items[0][notes]': 'Azul',
            'items[1][id]': '101',
            'items[1][product_id]': '6',
            'items[1][quantity]': '1',
            'items[1][width]': '0',
            'items[1][height]': '0',
            'items[1][unit_price]': '280',
        });
        expect(sent().body['items[0][artwork_file]']).toBeUndefined();
    });

    it('cambia a un producto por medidas: pide ancho y alto y usa su precio', async () => {
        api.post.mockResolvedValue({ data: detail() });
        const user = setup();
        const dialog = await openEdit(user, 'Instalación');

        const product = within(dialog).getByRole('combobox', {
            name: 'Producto',
        });
        await user.clear(product);
        await user.click(product);
        await user.click(await screen.findByRole('option', { name: /Taza/ }));
        expect(within(dialog).getByLabelText('Precio unitario')).toHaveValue(
            120
        );

        await user.clear(product);
        await user.click(product);
        await user.click(
            await screen.findByRole('option', { name: /Letrero neón/ })
        );
        expect(within(dialog).getByLabelText('Precio por m²')).toHaveValue(
            1500
        );
        await user.click(
            within(dialog).getByRole('button', { name: 'Guardar cambios' })
        );
        expect(
            await within(dialog).findByText(
                'Escribe el ancho: este producto se cotiza por medidas.'
            )
        ).toBeInTheDocument();
        expect(api.post).not.toHaveBeenCalled();

        await user.type(within(dialog).getByLabelText('Ancho (cm)'), '100');
        await user.type(within(dialog).getByLabelText('Alto (cm)'), '50');
        await user.click(
            within(dialog).getByRole('button', { name: 'Guardar cambios' })
        );

        await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
        expect(sent().body).toMatchObject({
            'items[1][id]': '101',
            'items[1][product_id]': '5',
            'items[1][width]': '100',
            'items[1][height]': '50',
            'items[1][quantity]': '1',
            'items[1][unit_price]': '1500',
        });
    });

    it('al regresar al producto que tenía, recupera sus valores guardados', async () => {
        const user = setup();
        const dialog = await openEdit(user, 'Letrero neón');
        const product = within(dialog).getByRole('combobox', {
            name: 'Producto',
        });

        await user.clear(product);
        await user.click(product);
        await user.click(await screen.findByRole('option', { name: /Taza/ }));
        expect(within(dialog).queryByLabelText('Ancho (cm)')).toBeNull();

        await user.clear(product);
        await user.click(product);
        await user.click(
            await screen.findByRole('option', { name: /Letrero neón/ })
        );
        expect(within(dialog).getByLabelText('Ancho (cm)')).toHaveValue(60);
        expect(within(dialog).getByLabelText('Alto (cm)')).toHaveValue(40);
        expect(within(dialog).getByLabelText('Precio por m²')).toHaveValue(
            1500
        );
    });

    it('muestra los errores 422 de la partida en su campo y los generales en un toast', async () => {
        const total =
            'El nuevo total ($260.00) es menor que lo ya pagado ($400.00). Ajusta o elimina pagos primero.';
        api.post.mockRejectedValue(
            httpError(422, {
                message: 'Datos inválidos',
                errors: {
                    'items.1.quantity': ['La cantidad no es válida.'],
                    total: [total],
                },
            })
        );
        const user = setup();
        const dialog = await openEdit(user, 'Instalación');
        await user.click(
            within(dialog).getByRole('button', { name: 'Guardar cambios' })
        );

        expect(
            await within(dialog).findByText('La cantidad no es válida.')
        ).toBeInTheDocument();
        expect(await screen.findByText(total)).toBeInTheDocument();
        expect(screen.getByRole('dialog')).toBeInTheDocument();
    });
});

describe('OrderDetail › eliminar orden', () => {
    beforeEach(() => {
        Object.values(api).forEach((fn) => fn.mockReset());
    });

    it('sin pagos: confirma, elimina y regresa al historial', async () => {
        api.delete.mockResolvedValue({ status: 204 });
        const user = setup(detail({ paid: '0.00' }));
        await screen.findByText('Letrero neón');

        await user.click(screen.getByRole('button', { name: 'Eliminar' }));
        const dialog = await screen.findByRole('alertdialog');
        expect(dialog).toHaveTextContent('¿Eliminar la orden #12?');
        await user.click(
            within(dialog).getByRole('button', { name: 'Eliminar' })
        );

        await waitFor(() =>
            expect(api.delete).toHaveBeenCalledWith('/orders/12')
        );
        expect(
            await screen.findByText('Orden #12 eliminada.')
        ).toBeInTheDocument();
        await waitFor(() =>
            expect(screen.getByTestId('location')).toHaveTextContent(
                /^\/sales\/history$/
            )
        );
        // No vuelve a pedir la orden eliminada
        expect(
            api.get.mock.calls.filter(([url]) => url === '/orders/12')
        ).toHaveLength(1);
    });

    it('con pagos avisa cuánto se pagó y también la elimina', async () => {
        api.delete.mockResolvedValue({ status: 204 });
        const user = setup(); // detail() tiene $400 pagados
        await screen.findByText('Letrero neón');

        await user.click(screen.getByRole('button', { name: 'Eliminar' }));
        const dialog = await screen.findByRole('alertdialog');
        expect(dialog).toHaveTextContent(
            'Tiene $400.00 en pagos registrados: también se eliminarán.'
        );
        await user.click(
            within(dialog).getByRole('button', { name: 'Eliminar' })
        );

        await waitFor(() =>
            expect(api.delete).toHaveBeenCalledWith('/orders/12')
        );
        await waitFor(() =>
            expect(screen.getByTestId('location')).toHaveTextContent(
                /^\/sales\/history$/
            )
        );
    });

    it('sin pagos no muestra el aviso de pagos', async () => {
        const user = setup(detail({ paid: '0.00' }));
        await screen.findByText('Letrero neón');

        await user.click(screen.getByRole('button', { name: 'Eliminar' }));

        expect(await screen.findByRole('alertdialog')).not.toHaveTextContent(
            'pagos registrados'
        );
    });

    it('si el servidor lo rechaza, muestra su mensaje y se queda', async () => {
        api.delete.mockRejectedValue(
            httpError(403, {
                message: 'No tienes permiso para eliminar esta orden.',
            })
        );
        const user = setup(detail({ paid: '0.00' }));
        await screen.findByText('Letrero neón');

        await user.click(screen.getByRole('button', { name: 'Eliminar' }));
        await user.click(
            within(await screen.findByRole('alertdialog')).getByRole('button', {
                name: 'Eliminar',
            })
        );

        expect(
            await screen.findByText(
                'No tienes permiso para eliminar esta orden.'
            )
        ).toBeInTheDocument();
        expect(screen.getByTestId('location')).toHaveTextContent(
            '/sales/history/12'
        );
    });
});
