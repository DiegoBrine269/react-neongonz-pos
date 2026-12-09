import { toast } from 'sonner';
import { useDeleteOrder } from '@/api/orders';
import ConfirmDialog from '@/components/ConfirmDialog';
import { errorMessage } from '@/lib/errors';
import { money } from '@/lib/format';
import { orderBalance } from './balance';

/**
 * Pide confirmar y elimina la orden con sus productos, pagos, entrega, PDF y
 * archivos de arte. Si tiene pagos, avisa cuánto se pagó (también se borran).
 * `onDeleted` corre después del toast de éxito.
 */
export default function DeleteOrderDialog({ order, onClose, onDeleted }) {
    const deleteOrder = useDeleteOrder();

    const confirm = () =>
        deleteOrder.mutate(order.id, {
            onSuccess: () => {
                toast.success(`Orden #${order.id} eliminada.`);
                onClose();
                onDeleted?.();
            },
            onError: (e) => {
                toast.error(errorMessage(e, 'No se pudo eliminar la orden.'));
                onClose();
            },
        });

    const { paid } = orderBalance(order);
    const paidWarning =
        paid > 0
            ? ` Tiene ${money.format(paid)} en pagos registrados: también se eliminarán.`
            : '';

    return (
        <ConfirmDialog
            open={!!order}
            onOpenChange={(open) => !open && onClose()}
            title={order ? `¿Eliminar la orden #${order.id}?` : ''}
            description={`Se eliminan también sus productos, pagos, la entrega, el PDF y los archivos de arte.${paidWarning} Esta acción no se puede deshacer.`}
            pending={deleteOrder.isPending}
            onConfirm={confirm}
        />
    );
}
