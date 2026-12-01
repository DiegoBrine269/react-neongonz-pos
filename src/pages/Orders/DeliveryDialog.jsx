import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { downloadInvoice, ordersApi } from '@/api/orders';
import FormDialog from '@/components/FormDialog';
import { errorMessage } from '@/lib/errors';
import { DeliveryInputs } from '@/pages/Sales/DeliveryFields';
import { money } from '@/lib/format';
import {
    DELIVERY_FEE_NOTE,
    deliveryPayload,
    toDatetimeLocal,
    validateDelivery,
} from '@/pages/Sales/orderSchema';

const schema = (orderDate) =>
    z
        .object({ station: z.any(), delivery_datetime: z.string() })
        .superRefine((values, ctx) => validateDelivery(values, ctx, orderDate));

/** Asigna o cambia la entrega de una cotización (PATCH /orders/{id}). */
export default function DeliveryDialog({ order, onClose }) {
    const patchOrder = ordersApi.usePatch();
    const current = order.delivery;

    const {
        control,
        register,
        handleSubmit,
        setError,
        formState: { errors, isSubmitting },
    } = useForm({
        resolver: zodResolver(schema(order.order_date)),
        defaultValues: {
            station: current?.station ?? null,
            delivery_datetime: toDatetimeLocal(current?.delivery_datetime),
        },
    });

    const onSubmit = async (values) => {
        try {
            const saved = await patchOrder.mutateAsync({
                id: order.id,
                delivery: deliveryPayload(values),
            });
            const fee = Number(saved?.delivery_fee) || 0;
            toast.success(
                (current ? 'Entrega actualizada.' : 'Entrega programada.') +
                    (fee && !Number(order.delivery_fee)
                        ? ` Se agregó la cuota de entrega de ${money.format(fee)}.`
                        : '')
            );
            onClose();
            downloadInvoice(order.id).catch(() =>
                toast.error('No se pudo descargar el PDF actualizado.')
            );
        } catch (e) {
            const serverErrors =
                e?.response?.status === 422 && e.response.data?.errors;
            if (!serverErrors) {
                toast.error(errorMessage(e, 'No se pudo guardar la entrega.'));
                return;
            }
            // "delivery.station_id" → "station"; lo demás, como mensaje general
            Object.entries(serverErrors).forEach(([key, [message]]) => {
                if (key === 'delivery.station_id')
                    setError('station', { message });
                else if (key === 'delivery.delivery_datetime')
                    setError('delivery_datetime', { message });
                else toast.error(message);
            });
        }
    };

    return (
        <FormDialog
            open
            onOpenChange={(open) => !open && onClose()}
            title={current ? 'Cambiar entrega' : 'Programar entrega'}
            description={`Estación y hora en que se entrega el pedido. ${DELIVERY_FEE_NOTE}`}
            onSubmit={handleSubmit(onSubmit)}
            submitting={isSubmitting}
            submitLabel={current ? 'Guardar cambios' : 'Programar entrega'}
        >
            <DeliveryInputs
                control={control}
                register={register}
                errors={errors}
                minDate={order.order_date}
                className=""
            />
        </FormDialog>
    );
}
