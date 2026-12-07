import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import LinkButton from '@/components/LinkButton';
import {
    ChevronLeft,
    ChevronRight,
    Eye,
    FileText,
    Plus,
    Trash2,
    X,
} from 'lucide-react';
import { useOrderStatuses, useOrdersPage } from '@/api/orders';
import ListState from '@/components/ListState';
import PageHeader from '@/components/PageHeader';
import RowActions from '@/components/RowActions';
import SearchInput from '@/components/SearchInput';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DatePicker } from '@/components/DatePicker';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { customerName, formatDate, money } from '@/lib/format';
import { canDeleteOrder, HAS_PAYMENTS_MESSAGE, orderBalance } from './balance';
import DeleteOrderDialog from './DeleteOrderDialog';
import { toast } from 'sonner';

const PAYMENT_FILTERS = [
    { value: 'all', label: 'Todos los pagos' },
    { value: 'pending', label: 'Con saldo pendiente' },
    { value: 'paid', label: 'Pagadas' },
];

const FILTER_KEYS = [
    'search',
    'order_status_id',
    'payment_status',
    'from',
    'to',
];

/** Lee los filtros de la URL (?search=…&page=2) para poder compartirla y volver. */
function useFilters() {
    const [params, setParams] = useSearchParams();
    const filters = Object.fromEntries(
        FILTER_KEYS.map((k) => [k, params.get(k) ?? ''])
    );
    const page = Number(params.get('page')) || 1;

    // Forma funcional: parte de la URL vigente aunque se llame con retraso
    const update = (changes) =>
        setParams(
            (prev) => {
                const next = new URLSearchParams(prev);
                Object.entries(changes).forEach(([k, v]) =>
                    v === '' || v == null || v === 'all'
                        ? next.delete(k)
                        : next.set(k, v)
                );
                // Cualquier cambio de filtro regresa a la página 1
                if (!('page' in changes)) next.delete('page');
                return next;
            },
            { replace: true }
        );

    const active = FILTER_KEYS.some((k) => filters[k]);
    const clear = () => setParams({}, { replace: true });

    return { filters, page, update, active, clear };
}

export default function OrdersHistory() {
    const navigate = useNavigate();
    const { filters, page, update, active, clear } = useFilters();
    const statuses = useOrderStatuses();
    const [toDelete, setToDelete] = useState(null);

    // Con pagos no se puede eliminar: se explica en vez de abrir la confirmación
    const askDelete = (order) =>
        canDeleteOrder(order)
            ? setToDelete(order)
            : toast.error(HAS_PAYMENTS_MESSAGE);

    // La búsqueda se manda 300 ms después de dejar de escribir
    const [search, setSearch] = useState(filters.search);
    const searchTimer = useRef();
    useEffect(() => () => clearTimeout(searchTimer.current), []);
    const onSearch = (value) => {
        setSearch(value);
        clearTimeout(searchTimer.current);
        searchTimer.current = setTimeout(() => update({ search: value }), 300);
    };

    const params = Object.fromEntries(
        Object.entries({ ...filters, page }).filter(([, v]) => v !== '')
    );
    const orders = useOrdersPage(params);
    const rows = orders.data?.data ?? [];

    const statusItems = [
        { value: 'all', label: 'Todos los estados' },
        ...(statuses.data ?? []).map((s) => ({
            value: String(s.id),
            label: s.name,
        })),
    ];

    const newButton = (
        <LinkButton to="/sales">
            <Plus />
            Nueva orden
        </LinkButton>
    );

    return (
        <div className="mx-auto max-w-6xl">
            <PageHeader
                title="Historial de órdenes"
                description={
                    orders.data
                        ? `${orders.data.total} órdenes${active ? ' con estos filtros' : ''}`
                        : undefined
                }
                actions={newButton}
            />

            <div className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-[1fr_auto_auto_auto_auto_auto]">
                <SearchInput
                    className="sm:max-w-none"
                    placeholder="Folio (#12) o cliente"
                    aria-label="Buscar órdenes"
                    value={search}
                    onChange={(e) => onSearch(e.target.value)}
                />
                <FilterSelect
                    label="Filtrar por estado"
                    items={statusItems}
                    value={filters.order_status_id || 'all'}
                    onChange={(v) => update({ order_status_id: v })}
                />
                <FilterSelect
                    label="Filtrar por pagos"
                    items={PAYMENT_FILTERS}
                    value={filters.payment_status || 'all'}
                    onChange={(v) => update({ payment_status: v })}
                />
                <DatePicker
                    aria-label="Desde"
                    title="Desde"
                    placeholder="Desde"
                    clearable
                    value={filters.from}
                    max={filters.to || undefined}
                    onChange={(from) => update({ from })}
                />
                <DatePicker
                    aria-label="Hasta"
                    title="Hasta"
                    placeholder="Hasta"
                    clearable
                    value={filters.to}
                    min={filters.from || undefined}
                    onChange={(to) => update({ to })}
                />
                {active && (
                    <Button
                        variant="ghost"
                        onClick={() => {
                            clearTimeout(searchTimer.current);
                            setSearch('');
                            clear();
                        }}
                    >
                        <X />
                        Limpiar
                    </Button>
                )}
            </div>

            <ListState
                query={orders}
                isEmpty={rows.length === 0}
                emptyIcon={FileText}
                emptyTitle={active ? 'Sin resultados' : 'Aún no hay órdenes'}
                emptyDescription={
                    active
                        ? 'Ninguna orden coincide con los filtros.'
                        : 'Las órdenes que guardes aparecerán aquí.'
                }
                emptyAction={!active && newButton}
            >
                <div
                    className={`rounded-xl border transition-opacity ${
                        orders.isPlaceholderData ? 'opacity-60' : ''
                    }`}
                >
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Folio</TableHead>
                                <TableHead>Cliente</TableHead>
                                <TableHead className="hidden md:table-cell">
                                    Estado
                                </TableHead>
                                <TableHead className="text-right">
                                    Total
                                </TableHead>
                                <TableHead className="hidden text-right lg:table-cell">
                                    Pagado
                                </TableHead>
                                <TableHead className="text-right">
                                    Saldo
                                </TableHead>
                                <TableHead className="w-10">
                                    <span className="sr-only">Acciones</span>
                                </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {rows.map((order) => {
                                const b = orderBalance(order);
                                const href = `/sales/history/${order.id}`;
                                return (
                                    <TableRow
                                        key={order.id}
                                        className="cursor-pointer"
                                        onClick={() => navigate(href)}
                                    >
                                        <TableCell>
                                            <Link
                                                to={href}
                                                className="font-medium hover:underline"
                                                onClick={(e) =>
                                                    e.stopPropagation()
                                                }
                                            >
                                                #{order.id}
                                            </Link>
                                            <div className="text-xs whitespace-nowrap text-muted-foreground">
                                                {formatDate(order.order_date)}
                                            </div>
                                        </TableCell>
                                        <TableCell className="max-w-56">
                                            <div className="truncate">
                                                {customerName(order.customer)}
                                            </div>
                                            <div className="text-xs text-muted-foreground">
                                                {order.items_count}{' '}
                                                {order.items_count === 1
                                                    ? 'producto'
                                                    : 'productos'}
                                            </div>
                                        </TableCell>
                                        <TableCell className="hidden md:table-cell">
                                            <Badge variant="outline">
                                                {order.status?.name}
                                            </Badge>
                                        </TableCell>
                                        <TableCell className="text-right tabular-nums">
                                            {money.format(b.total)}
                                        </TableCell>
                                        <TableCell className="hidden text-right tabular-nums text-muted-foreground lg:table-cell">
                                            {money.format(b.paid)}
                                        </TableCell>
                                        <TableCell className="text-right tabular-nums">
                                            {b.isPaid ? (
                                                <Badge variant="secondary">
                                                    Pagada
                                                </Badge>
                                            ) : (
                                                <span className="font-medium">
                                                    {money.format(b.balance)}
                                                </span>
                                            )}
                                        </TableCell>
                                        {/* El menú no debe abrir el detalle (clic en la fila) */}
                                        <TableCell
                                            onClick={(e) => e.stopPropagation()}
                                        >
                                            <RowActions
                                                label={`la orden #${order.id}`}
                                                actions={[
                                                    {
                                                        label: 'Ver detalle',
                                                        icon: Eye,
                                                        onClick: () =>
                                                            navigate(href),
                                                    },
                                                    {
                                                        label: 'Eliminar',
                                                        icon: Trash2,
                                                        destructive: true,
                                                        separatorBefore: true,
                                                        onClick: () =>
                                                            askDelete(order),
                                                    },
                                                ]}
                                            />
                                        </TableCell>
                                    </TableRow>
                                );
                            })}
                        </TableBody>
                    </Table>
                </div>

                {orders.data?.last_page > 1 && (
                    <nav
                        aria-label="Paginación"
                        className="mt-4 flex items-center justify-between gap-2 text-sm"
                    >
                        <span className="text-muted-foreground">
                            Página {orders.data.current_page} de{' '}
                            {orders.data.last_page}
                        </span>
                        <div className="flex gap-2">
                            <Button
                                variant="outline"
                                size="sm"
                                disabled={page <= 1}
                                onClick={() => update({ page: page - 1 })}
                            >
                                <ChevronLeft />
                                Anterior
                            </Button>
                            <Button
                                variant="outline"
                                size="sm"
                                disabled={page >= orders.data.last_page}
                                onClick={() => update({ page: page + 1 })}
                            >
                                Siguiente
                                <ChevronRight />
                            </Button>
                        </div>
                    </nav>
                )}
            </ListState>

            {toDelete && (
                <DeleteOrderDialog
                    order={toDelete}
                    onClose={() => setToDelete(null)}
                />
            )}
        </div>
    );
}

function FilterSelect({ label, items, value, onChange }) {
    return (
        <Select items={items} value={value} onValueChange={onChange}>
            <SelectTrigger className="w-full lg:w-48" aria-label={label}>
                <SelectValue />
            </SelectTrigger>
            <SelectContent>
                {items.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                        {item.label}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}
