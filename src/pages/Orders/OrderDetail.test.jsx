import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { matches } from '@/lib/format';
import { fakeGet, httpError, renderRoute } from '@/test/utils';
import {
    delivery,
    detail,
    paymentMethods,
    stations,
    statuses,
} from './fixtures';
import OrderDetail from './OrderDetail';

const api = vi.hoisted(() => ({
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
}));
vi.mock('@/lib/api', () => ({ api }));

function setup(order = detail(), { url = '/sales/history/12' } = {}) {
    api.get.mockImplementation(
        fakeGet({
            ...(order && { '/orders/12': order }),
            '/order-statuses': statuses,
            '/payment-methods': paymentMethods,
            // Búsqueda del servidor por nombre
            '/stations': ({ search }) =>
                stations.filter((s) => matches(search, s.name)),
            '/orders/12/invoice': new Blob(['%PDF-1.7'], {
                type: 'application/pdf',
            }),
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
        const setDatetime = (dialog, value) =>
            fireEvent.change(within(dialog).getByLabelText('Fecha y hora'), {
                target: { value },
            });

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

            setDatetime(dialog, '2026-12-05T15:30');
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

            // La cotización es del 1 dic 2026
            setDatetime(dialog, '2026-11-30T10:00');
            await user.click(submit);
            expect(
                await within(dialog).findByText(
                    'La entrega no puede ser antes de la fecha de la cotización.'
                )
            ).toBeInTheDocument();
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
            expect(within(dialog).getByLabelText('Fecha y hora')).toHaveValue(
                '2026-12-05T15:30'
            );

            setDatetime(dialog, '2026-12-06T10:00');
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
                setDatetime(dialog, '2026-12-05T15:30');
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
