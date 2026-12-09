import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import LinkButton from '@/components/LinkButton';
import {
    FileDown,
    FileX,
    MapPin,
    Paperclip,
    Pencil,
    Plus,
    Trash2,
    Wallet,
} from 'lucide-react';
import { toast } from 'sonner';
import {
    ordersApi,
    useDeletePayment,
    useDownloadInvoice,
    useOrderStatuses,
    usePaymentMethods,
    useSaveOrderItems,
} from '@/api/orders';
import ConfirmDialog from '@/components/ConfirmDialog';
import { StationMeta } from '@/components/StationCombobox';
import ListState from '@/components/ListState';
import PageHeader from '@/components/PageHeader';
import RowActions from '@/components/RowActions';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardAction,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import {
    Empty,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from '@/components/ui/empty';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { errorMessage } from '@/lib/errors';
import { customerName, formatDate, formatDateTime, money } from '@/lib/format';
import { hasDimensions, ORDER_STATUS } from '@/pages/Sales/orderSchema';
import ItemDialog from './ItemDialog';
import { orderBalance, toCents } from './balance';
import { itemsWithout } from './orderItems';
import DeleteOrderDialog from './DeleteOrderDialog';
import DeliveryDialog from './DeliveryDialog';
import PaymentDialog from './PaymentDialog';
import SettleStatusDialog from './SettleStatusDialog';

const qty = new Intl.NumberFormat('es-MX', { maximumFractionDigits: 2 });

export default function OrderDetail() {
    const { id } = useParams();
    const order = ordersApi.useOne(id);
    const download = useDownloadInvoice();
    const navigate = useNavigate();
    const [deleting, setDeleting] = useState(false);

    return (
        <div className="mx-auto max-w-6xl">
            <PageHeader
                title={`Cotización #${id}`}
                description={
                    order.data ? formatDate(order.data.order_date) : undefined
                }
                backTo="/sales/history"
                actions={
                    order.data && (
                        <>
                            <Button
                                variant="outline"
                                className="text-destructive hover:text-destructive"
                                onClick={() => setDeleting(true)}
                            >
                                <Trash2 />
                                Eliminar
                            </Button>
                            <Button
                                variant="outline"
                                onClick={() =>
                                    download.mutate(order.data.id, {
                                        onError: () =>
                                            toast.error(
                                                'No se pudo descargar el PDF.'
                                            ),
                                    })
                                }
                                disabled={download.isPending}
                            >
                                <FileDown />
                                {download.isPending
                                    ? 'Descargando…'
                                    : 'Descargar PDF'}
                            </Button>
                        </>
                    )
                }
            />
            {deleting && (
                <DeleteOrderDialog
                    order={order.data}
                    onClose={() => setDeleting(false)}
                    onDeleted={() =>
                        navigate('/sales/history', { replace: true })
                    }
                />
            )}
            <ListState
                query={order}
                isEmpty={false}
                emptyIcon={FileX}
                notFoundTitle="Cotización no encontrada"
                emptyAction={
                    <LinkButton to="/sales/history" variant="outline">
                        Ver historial
                    </LinkButton>
                }
            >
                {order.data && <OrderContent order={order.data} />}
            </ListState>
        </div>
    );
}

function OrderContent({ order }) {
    const balance = orderBalance(order);

    return (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
            <div className="grid min-w-0 gap-6">
                <ItemsCard order={order} />
                <DeliveryCard order={order} />
                <PaymentsCard order={order} balance={balance} />
            </div>
            <SummaryCard order={order} balance={balance} />
        </div>
    );
}

function SummaryCard({ order, balance }) {
    const statuses = useOrderStatuses();
    const patchOrder = ordersApi.usePatch();
    // Pagada: no puede regresar a "Pendiente de pago" (el servidor lo rechaza)
    const statusItems = (statuses.data ?? []).map((s) => ({
        value: s.id,
        label: s.name,
        disabled: balance.isPaid && s.id === ORDER_STATUS.PENDING_PAYMENT,
    }));

    const changeStatus = (statusId) =>
        patchOrder.mutate(
            { id: order.id, order_status_id: statusId },
            {
                onSuccess: (o) =>
                    toast.success(`Estado cambiado a “${o.status?.name}”.`),
                onError: (e) => toast.error(errorMessage(e)),
            }
        );

    const c = order.customer;
    const fee = Number(order.delivery_fee) || 0;

    return (
        <Card className="lg:sticky lg:top-0">
            <CardHeader>
                <CardTitle>Resumen</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 text-sm">
                <div>
                    <div className="text-xs text-muted-foreground">Cliente</div>
                    <Link
                        to={`/customers/${c?.id}/edit`}
                        className="font-medium hover:underline"
                    >
                        {customerName(c)}
                    </Link>
                    {c?.email && (
                        <div className="text-muted-foreground">{c.email}</div>
                    )}
                    {c?.phone && (
                        <div className="text-muted-foreground tabular-nums">
                            {c.phone}
                        </div>
                    )}
                </div>

                <div className="grid gap-1.5">
                    <label
                        htmlFor="order-status"
                        className="text-xs text-muted-foreground"
                    >
                        Estado
                    </label>
                    <Select
                        items={statusItems}
                        value={order.order_status_id}
                        onValueChange={changeStatus}
                        disabled={patchOrder.isPending}
                    >
                        <SelectTrigger id="order-status" className="w-full">
                            <SelectValue placeholder={order.status?.name} />
                        </SelectTrigger>
                        <SelectContent>
                            {statusItems.map((s) => (
                                <SelectItem
                                    key={s.value}
                                    value={s.value}
                                    disabled={s.disabled}
                                >
                                    {s.label}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    {balance.isPaid &&
                        order.order_status_id ===
                            ORDER_STATUS.PENDING_PAYMENT && (
                            <p className="text-xs text-muted-foreground">
                                Ya está pagada: elige otro estado.
                            </p>
                        )}
                </div>

                <Separator />

                <dl className="grid gap-1.5">
                    {fee > 0 && (
                        <>
                            <Row
                                label="Productos"
                                value={money.format(
                                    (toCents(order.total) - toCents(fee)) / 100
                                )}
                            />
                            <Row
                                label="Cuota de entrega"
                                value={money.format(fee)}
                            />
                        </>
                    )}
                    <Row label="Total" value={money.format(balance.total)} />
                    <Row label="Pagado" value={money.format(balance.paid)} />
                    <Row
                        label="Saldo pendiente"
                        value={
                            balance.isPaid ? (
                                <Badge variant="secondary">Pagada</Badge>
                            ) : (
                                money.format(balance.balance)
                            )
                        }
                        strong
                    />
                </dl>
                <div
                    className="h-2 overflow-hidden rounded-full bg-muted"
                    role="progressbar"
                    aria-label="Porcentaje pagado"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(balance.progress * 100)}
                >
                    <div
                        className="h-full bg-brand transition-[width]"
                        style={{ width: `${balance.progress * 100}%` }}
                    />
                </div>
            </CardContent>
        </Card>
    );
}

function Row({ label, value, strong }) {
    return (
        <div
            className={`flex items-center justify-between ${strong ? 'font-semibold' : ''}`}
        >
            <dt className={strong ? '' : 'text-muted-foreground'}>{label}</dt>
            <dd className="tabular-nums">{value}</dd>
        </div>
    );
}

function ItemsCard({ order }) {
    const items = order.items ?? [];
    const save = useSaveOrderItems();
    const [adding, setAdding] = useState(false);
    const [editing, setEditing] = useState(null);
    const [toRemove, setToRemove] = useState(null);
    const onlyOne = items.length <= 1;

    // El backend recibe la lista completa: la partida que no va, se elimina
    const remove = () =>
        save.mutate(
            { orderId: order.id, items: itemsWithout(items, toRemove.id) },
            {
                onSuccess: (o) =>
                    toast.success(
                        `Se quitó ${toRemove.product?.name ?? 'el producto'}. Nuevo total: ${money.format(Number(o.total))}.`
                    ),
                onError: (e) => toast.error(errorMessage(e)),
                onSettled: () => setToRemove(null),
            }
        );

    return (
        <Card>
            <CardHeader>
                <CardTitle>Productos</CardTitle>
                <CardDescription>
                    {items.length} {items.length === 1 ? 'partida' : 'partidas'}
                </CardDescription>
                <CardAction>
                    <Button size="sm" onClick={() => setAdding(true)}>
                        <Plus />
                        Agregar producto
                    </Button>
                </CardAction>
            </CardHeader>
            <CardContent>
                <div className="rounded-xl border">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Producto</TableHead>
                                <TableHead className="hidden sm:table-cell">
                                    Medidas
                                </TableHead>
                                <TableHead className="text-right">
                                    Cant.
                                </TableHead>
                                <TableHead className="hidden text-right md:table-cell">
                                    Precio
                                </TableHead>
                                <TableHead className="text-right">
                                    Subtotal
                                </TableHead>
                                <TableHead className="w-20">
                                    <span className="sr-only">Acciones</span>
                                </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {items.map((item) => {
                                const byArea = hasDimensions(item);
                                return (
                                    <TableRow key={item.id}>
                                        <TableCell className="max-w-64 align-top">
                                            <div className="truncate font-medium">
                                                {item.product?.name}
                                            </div>
                                            {item.notes && (
                                                <div className="text-xs whitespace-normal text-muted-foreground">
                                                    {item.notes}
                                                </div>
                                            )}
                                            {item.artwork_url && (
                                                <a
                                                    href={item.artwork_url}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                                                >
                                                    <Paperclip className="size-3" />
                                                    Archivo de arte
                                                </a>
                                            )}
                                        </TableCell>
                                        <TableCell className="hidden align-top whitespace-nowrap tabular-nums sm:table-cell">
                                            {byArea
                                                ? `${qty.format(item.width)} × ${qty.format(item.height)} cm`
                                                : '—'}
                                        </TableCell>
                                        <TableCell className="text-right align-top tabular-nums">
                                            {qty.format(item.quantity)}{' '}
                                            <span className="text-muted-foreground">
                                                {item.product?.unit?.symbol}
                                            </span>
                                        </TableCell>
                                        <TableCell className="hidden text-right align-top tabular-nums md:table-cell">
                                            {money.format(
                                                Number(item.unit_price)
                                            )}
                                            {byArea && (
                                                <span className="text-muted-foreground">
                                                    {' '}
                                                    /m²
                                                </span>
                                            )}
                                        </TableCell>
                                        <TableCell className="text-right align-top font-medium tabular-nums">
                                            {money.format(
                                                Number(item.subtotal)
                                            )}
                                        </TableCell>
                                        <TableCell className="align-top whitespace-nowrap">
                                            <Button
                                                size="icon-sm"
                                                variant="ghost"
                                                onClick={() => setEditing(item)}
                                                aria-label={`Editar ${item.product?.name ?? 'producto'}`}
                                            >
                                                <Pencil />
                                            </Button>
                                            <Button
                                                size="icon-sm"
                                                variant="ghost"
                                                onClick={() =>
                                                    setToRemove(item)
                                                }
                                                disabled={onlyOne}
                                                title={
                                                    onlyOne
                                                        ? 'La orden debe tener al menos un producto'
                                                        : undefined
                                                }
                                                aria-label={`Quitar ${item.product?.name ?? 'producto'}`}
                                            >
                                                <Trash2 />
                                            </Button>
                                        </TableCell>
                                    </TableRow>
                                );
                            })}
                        </TableBody>
                    </Table>
                </div>
            </CardContent>

            {adding && (
                <ItemDialog order={order} onClose={() => setAdding(false)} />
            )}
            {editing && (
                <ItemDialog
                    key={editing.id}
                    order={order}
                    item={editing}
                    onClose={() => setEditing(null)}
                />
            )}

            <ConfirmDialog
                open={!!toRemove}
                onOpenChange={(open) => !open && setToRemove(null)}
                title={
                    toRemove
                        ? `¿Quitar ${toRemove.product?.name ?? 'el producto'}?`
                        : ''
                }
                description={
                    toRemove
                        ? `Se descontará su subtotal de ${money.format(Number(toRemove.subtotal))}${order.delivery ? ' y se recalculará la cuota de entrega' : ''}. El PDF se actualiza.`
                        : undefined
                }
                confirmLabel="Quitar"
                pending={save.isPending}
                onConfirm={remove}
            />
        </Card>
    );
}

function DeliveryCard({ order }) {
    const patchOrder = ordersApi.usePatch();
    const [editing, setEditing] = useState(false);
    const [confirmRemove, setConfirmRemove] = useState(false);
    const delivery = order.delivery;
    const fee = Number(order.delivery_fee) || 0;
    const feeText = money.format(fee);

    const remove = () =>
        patchOrder.mutate(
            { id: order.id, delivery: null },
            {
                onSuccess: () =>
                    toast.success(
                        fee
                            ? `Entrega quitada. Se quitó la cuota de entrega de ${feeText}.`
                            : 'Entrega quitada.'
                    ),
                onError: (e) => toast.error(errorMessage(e)),
                onSettled: () => setConfirmRemove(false),
            }
        );

    return (
        <Card>
            <CardHeader>
                <CardTitle>Entrega</CardTitle>
                <CardDescription>
                    {delivery
                        ? formatDateTime(delivery.delivery_datetime)
                        : 'Sin entrega programada'}
                </CardDescription>
                <CardAction className="flex gap-2">
                    {delivery ? (
                        <>
                            <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setEditing(true)}
                            >
                                <Pencil />
                                Cambiar
                            </Button>
                            <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => setConfirmRemove(true)}
                                aria-label="Quitar entrega"
                            >
                                <Trash2 />
                            </Button>
                        </>
                    ) : (
                        <Button size="sm" onClick={() => setEditing(true)}>
                            <Plus />
                            Programar entrega
                        </Button>
                    )}
                </CardAction>
            </CardHeader>
            {delivery && (
                <CardContent>
                    <div className="flex items-start gap-3 rounded-xl border p-4 text-sm">
                        <MapPin className="mt-0.5 size-4 text-brand" />
                        <div className="grid gap-0.5">
                            <span className="font-medium">
                                {delivery.station?.name}
                            </span>
                            <StationMeta
                                station={delivery.station}
                                className="text-muted-foreground"
                            />
                            {fee > 0 && (
                                <span className="text-muted-foreground">
                                    Cuota de entrega: {feeText}
                                </span>
                            )}
                        </div>
                    </div>
                </CardContent>
            )}

            {editing && (
                <DeliveryDialog
                    order={order}
                    onClose={() => setEditing(false)}
                />
            )}

            <ConfirmDialog
                open={confirmRemove}
                onOpenChange={setConfirmRemove}
                title="¿Quitar la entrega?"
                description={
                    delivery
                        ? `${delivery.station?.name}, ${formatDateTime(delivery.delivery_datetime)}.${fee ? ` También se quitará la cuota de entrega de ${feeText}.` : ''}`
                        : undefined
                }
                confirmLabel="Quitar"
                pending={patchOrder.isPending}
                onConfirm={remove}
            />
        </Card>
    );
}

function PaymentsCard({ order, balance }) {
    const methods = usePaymentMethods();
    const deletePayment = useDeletePayment();
    // undefined = cerrado, null = nuevo, objeto = editar
    const [editing, setEditing] = useState(undefined);
    const [toDelete, setToDelete] = useState(null);
    // Un pago liquidó la orden: se pregunta en qué estado queda
    const [settled, setSettled] = useState(false);
    const payments = order.payments ?? [];

    const methodLabel = (value) =>
        methods.data?.find((m) => m.value === value)?.label ?? value;

    const confirmDelete = () =>
        deletePayment.mutate(toDelete.id, {
            onSuccess: () => toast.success('Pago eliminado.'),
            onError: (e) => toast.error(errorMessage(e)),
            onSettled: () => setToDelete(null),
        });

    return (
        <Card>
            <CardHeader>
                <CardTitle>Pagos</CardTitle>
                <CardDescription>
                    {payments.length
                        ? `${payments.length} ${payments.length === 1 ? 'pago' : 'pagos'} · ${money.format(balance.paid)}`
                        : 'Sin pagos registrados'}
                </CardDescription>
                <CardAction>
                    <Button
                        size="sm"
                        onClick={() => setEditing(null)}
                        disabled={balance.balance <= 0}
                        title={
                            balance.balance <= 0
                                ? 'La cotización ya está pagada'
                                : undefined
                        }
                    >
                        <Plus />
                        Registrar pago
                    </Button>
                </CardAction>
            </CardHeader>
            <CardContent>
                {payments.length === 0 ? (
                    <Empty className="border">
                        <EmptyHeader>
                            <EmptyMedia variant="icon">
                                <Wallet />
                            </EmptyMedia>
                            <EmptyTitle>Sin pagos</EmptyTitle>
                            <EmptyDescription>
                                Saldo pendiente: {money.format(balance.balance)}
                            </EmptyDescription>
                        </EmptyHeader>
                    </Empty>
                ) : (
                    <div className="rounded-xl border">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Fecha</TableHead>
                                    <TableHead>Método</TableHead>
                                    <TableHead className="hidden sm:table-cell">
                                        Referencia
                                    </TableHead>
                                    <TableHead className="text-right">
                                        Monto
                                    </TableHead>
                                    <TableHead className="w-12">
                                        <span className="sr-only">
                                            Acciones
                                        </span>
                                    </TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {payments.map((p) => (
                                    <TableRow key={p.id}>
                                        <TableCell className="whitespace-nowrap">
                                            {formatDate(p.payment_date)}
                                        </TableCell>
                                        <TableCell>
                                            {methodLabel(p.method)}
                                            {p.notes && (
                                                <div className="text-xs text-muted-foreground">
                                                    {p.notes}
                                                </div>
                                            )}
                                        </TableCell>
                                        <TableCell className="hidden text-muted-foreground sm:table-cell">
                                            {p.reference || '—'}
                                        </TableCell>
                                        <TableCell className="text-right font-medium tabular-nums">
                                            {money.format(Number(p.amount))}
                                        </TableCell>
                                        <TableCell>
                                            <RowActions
                                                label={`pago de ${money.format(Number(p.amount))}`}
                                                actions={[
                                                    {
                                                        label: 'Editar',
                                                        icon: Pencil,
                                                        onClick: () =>
                                                            setEditing(p),
                                                    },
                                                    {
                                                        label: 'Eliminar',
                                                        icon: Trash2,
                                                        destructive: true,
                                                        separatorBefore: true,
                                                        onClick: () =>
                                                            setToDelete(p),
                                                    },
                                                ]}
                                            />
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </div>
                )}
            </CardContent>

            {editing !== undefined && (
                <PaymentDialog
                    orderId={order.id}
                    balance={balance.balance}
                    payment={editing}
                    onClose={() => setEditing(undefined)}
                    onSettled={() => setSettled(true)}
                />
            )}

            {settled && (
                <SettleStatusDialog
                    order={order}
                    onClose={() => setSettled(false)}
                />
            )}

            <ConfirmDialog
                open={!!toDelete}
                onOpenChange={(open) => !open && setToDelete(null)}
                title={
                    toDelete
                        ? `¿Eliminar el pago de ${money.format(Number(toDelete.amount))}?`
                        : ''
                }
                description="El saldo pendiente de la cotización aumentará."
                pending={deletePayment.isPending}
                onConfirm={confirmDelete}
            />
        </Card>
    );
}
