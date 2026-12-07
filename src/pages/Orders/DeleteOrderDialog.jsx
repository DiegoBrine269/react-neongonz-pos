import { toast } from 'sonner';
import { useDeleteOrder } from '@/api/orders';
import ConfirmDialog from '@/components/ConfirmDialog';
import { errorMessage } from '@/lib/errors';

/**
 * Pide confirmar y elimina la orden (con sus productos, entrega, PDF y
 * archivos de arte). Con pagos no se ofrece: usa `canDeleteOrder` antes de
 * abrirlo. `onDeleted` corre después del toast de éxito.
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

    return (
        <ConfirmDialog
            open={!!order}
            onOpenChange={(open) => !open && onClose()}
            title={order ? `¿Eliminar la orden #${order.id}?` : ''}
            description="Se eliminan también sus productos, la entrega, el PDF y los archivos de arte. Esta acción no se puede deshacer."
            pending={deleteOrder.isPending}
            onConfirm={confirm}
        />
    );
}
