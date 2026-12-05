import { useState } from 'react';
import { toast } from 'sonner';
import { ordersApi, useOrderStatuses } from '@/api/orders';
import FormDialog from '@/components/FormDialog';
import { Field, FieldLabel } from '@/components/ui/field';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { errorMessage } from '@/lib/errors';
import { allowedStatusIds } from '@/pages/Sales/orderSchema';

/**
 * Se abre cuando un pago liquida la orden: pregunta en qué estado queda.
 * Ofrece los mismos que una orden con anticipo (2 a 5: de "Por confirmar
 * diseño" a "Finalizada"). "Cancelar" deja el estado como está.
 */
export default function SettleStatusDialog({ order, onClose }) {
    const statuses = useOrderStatuses();
    const patchOrder = ordersApi.usePatch();
    const ids = allowedStatusIds(true);
    const items = (statuses.data ?? [])
        .filter((s) => ids.includes(s.id))
        .map((s) => ({ value: s.id, label: s.name }));
    const [statusId, setStatusId] = useState(
        ids.includes(order.order_status_id) ? order.order_status_id : ids[0]
    );

    const onSubmit = (e) => {
        e.preventDefault();
        patchOrder.mutate(
            { id: order.id, order_status_id: statusId },
            {
                onSuccess: (o) => {
                    toast.success(`Estado cambiado a “${o.status?.name}”.`);
                    onClose();
                },
                onError: (err) => toast.error(errorMessage(err)),
            }
        );
    };

    return (
        <FormDialog
            open
            onOpenChange={(open) => !open && onClose()}
            title="Orden liquidada"
            description={`La orden #${order.id} quedó pagada. ¿En qué estado queda?`}
            onSubmit={onSubmit}
            submitting={patchOrder.isPending}
            submitLabel="Guardar estado"
        >
            <Field>
                <FieldLabel htmlFor="settle-status">Estado</FieldLabel>
                <Select
                    items={items}
                    value={statusId}
                    onValueChange={setStatusId}
                >
                    <SelectTrigger id="settle-status" className="w-full">
                        <SelectValue
                            placeholder={
                                statuses.isLoading ? 'Cargando…' : 'Elige'
                            }
                        />
                    </SelectTrigger>
                    <SelectContent>
                        {items.map((s) => (
                            <SelectItem key={s.value} value={s.value}>
                                {s.label}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </Field>
        </FormDialog>
    );
}
