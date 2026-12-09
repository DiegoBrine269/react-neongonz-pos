import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
    ArrowRight,
    CalendarClock,
    ClipboardList,
    HandCoins,
    Minus,
    Plus,
    Receipt,
    Table2,
    TrendingDown,
    TrendingUp,
    Truck,
    Wallet,
} from 'lucide-react';
import { useDashboard } from '@/api/dashboard';
import LinkButton from '@/components/LinkButton';
import ListState from '@/components/ListState';
import PageHeader from '@/components/PageHeader';
import { StationMeta } from '@/components/StationCombobox';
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
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import {
    customerName,
    formatDate,
    formatDateTime,
    money,
    percent,
} from '@/lib/format';
import { cn } from '@/lib/utils';
import { orderBalance } from '@/pages/Orders/balance';
import { BarList, DailyChart } from './charts';
import { change } from './dashboardFormat';

const MEASURES = [
    { value: 'collected', label: 'Cobrado' },
    { value: 'sold', label: 'Vendido' },
];

const monthName = new Intl.DateTimeFormat('es-MX', { month: 'long' });

/** Inicio: lo de hoy, el mes, gráficas y lo que sigue (órdenes y entregas). */
export default function Dashboard() {
    const dashboard = useDashboard();
    const data = dashboard.data;

    return (
        <div className="mx-auto max-w-7xl">
            <PageHeader
                title="Inicio"
                description={
                    data ? `Resumen al ${formatDate(data.date)}` : undefined
                }
                actions={
                    <>
                        <LinkButton to="/orders" variant="outline">
                            Historial
                        </LinkButton>
                        <LinkButton to="/orders/new">
                            <Plus />
                            Nueva orden
                        </LinkButton>
                    </>
                }
            />
            <ListState query={dashboard} isEmpty={false}>
                {data && <DashboardContent data={data} />}
            </ListState>
        </div>
    );
}

function DashboardContent({ data }) {
    const { today, yesterday, month, previous_month: prevMonth } = data;
    const [y, m] = data.date.split('-').map(Number);
    const prevMonthName = monthName.format(new Date(y, m - 2, 1));

    return (
        <div className="grid gap-4">
            {/* Indicadores */}
            <section
                aria-label="Indicadores"
                className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
            >
                <StatCard
                    icon={HandCoins}
                    label="Cobrado hoy"
                    value={money.format(Number(today.collected))}
                    detail={`${today.payments_count} ${today.payments_count === 1 ? 'pago' : 'pagos'}`}
                    trend={
                        <Trend
                            current={today.collected}
                            previous={yesterday.collected}
                            versus="ayer"
                            previousText={money.format(
                                Number(yesterday.collected)
                            )}
                        />
                    }
                />
                <StatCard
                    icon={Receipt}
                    label="Órdenes de hoy"
                    value={today.orders_count}
                    detail={`Vendido ${money.format(Number(today.sold))}`}
                    trend={
                        <Trend
                            current={today.orders_count}
                            previous={yesterday.orders_count}
                            versus="ayer"
                            previousText={String(yesterday.orders_count)}
                        />
                    }
                />
                <StatCard
                    icon={Wallet}
                    label="Cobrado en el mes"
                    value={money.format(Number(month.collected))}
                    detail={`${month.orders_count} ${month.orders_count === 1 ? 'orden' : 'órdenes'} · ticket promedio ${money.format(Number(month.average_ticket))}`}
                    trend={
                        <Trend
                            current={month.collected}
                            previous={prevMonth.collected}
                            versus={`el mismo tramo de ${prevMonthName}`}
                            previousText={money.format(
                                Number(prevMonth.collected)
                            )}
                        />
                    }
                />
                <StatCard
                    icon={ClipboardList}
                    label="Por cobrar"
                    value={money.format(Number(data.receivable.amount))}
                    detail={`${data.receivable.orders_count} ${data.receivable.orders_count === 1 ? 'orden' : 'órdenes'} con saldo`}
                    trend={
                        data.receivable.orders_count > 0 && (
                            <Link
                                to="/orders?payment_status=pending"
                                className="inline-flex items-center gap-1 text-xs font-medium hover:underline"
                            >
                                Ver órdenes con saldo
                                <ArrowRight className="size-3" />
                            </Link>
                        )
                    }
                />
            </section>

            <div className="grid gap-4 lg:grid-cols-3">
                <DailyCard days={data.daily} className="lg:col-span-2" />
                <PipelineCard pipeline={data.pipeline} />
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
                <Card>
                    <CardHeader>
                        <CardTitle>Cobrado por método</CardTitle>
                        <CardDescription>Este mes</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <BarList
                            label="Cobrado por método de pago"
                            emptyText="Aún no hay pagos este mes."
                            rows={data.payment_methods.map((p) => ({
                                key: p.method,
                                label: p.label,
                                value: Number(p.amount),
                                display: money.format(Number(p.amount)),
                                hint: `${p.payments} ${p.payments === 1 ? 'pago' : 'pagos'}`,
                            }))}
                        />
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader>
                        <CardTitle>Lo más vendido</CardTitle>
                        <CardDescription>Este mes, por importe</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <BarList
                            label="Productos más vendidos"
                            emptyText="Aún no hay ventas este mes."
                            rows={data.top_products.map((p) => ({
                                key: p.product_id,
                                label: p.name,
                                value: Number(p.amount),
                                display: money.format(Number(p.amount)),
                                hint: `${Number(p.quantity)} en ${p.orders} ${p.orders === 1 ? 'orden' : 'órdenes'}`,
                            }))}
                        />
                    </CardContent>
                </Card>
            </div>

            <div className="grid gap-4 lg:grid-cols-3">
                <RecentOrdersCard
                    orders={data.recent_orders}
                    className="lg:col-span-2"
                />
                <DeliveriesCard
                    deliveries={data.upcoming_deliveries}
                    today={data.date}
                />
            </div>
        </div>
    );
}

function StatCard({ icon: Icon, label, value, detail, trend }) {
    return (
        <Card size="sm">
            <CardHeader>
                <CardDescription className="flex items-center gap-2">
                    <Icon className="size-4" />
                    {label}
                </CardDescription>
                <CardTitle className="text-2xl font-semibold tabular-nums sm:text-3xl">
                    {value}
                </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-1 text-sm">
                <span className="text-muted-foreground">{detail}</span>
                {trend}
            </CardContent>
        </Card>
    );
}

/** "↑ 25 % vs. ayer ($400.00)". Ícono + texto: no depende del color. */
function Trend({ current, previous, versus, previousText }) {
    const delta = change(current, previous);
    const same = Number(current) === Number(previous);
    const Icon =
        delta == null || same ? Minus : delta > 0 ? TrendingUp : TrendingDown;
    const text = same
        ? `Igual que ${versus}`
        : delta == null
          ? `${versus[0].toUpperCase()}${versus.slice(1)}: ${previousText}`
          : `${delta > 0 ? '+' : '−'}${percent.format(Math.abs(delta))} vs. ${versus} (${previousText})`;

    return (
        <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <Icon className="size-3.5 shrink-0 text-foreground" />
            {text}
        </span>
    );
}

function DailyCard({ days, className }) {
    const [measure, setMeasure] = useState('collected');
    const [table, setTable] = useState(false);
    const label = MEASURES.find((m) => m.value === measure).label;
    const total = days.reduce((sum, d) => sum + Number(d[measure]), 0);

    return (
        <Card className={className}>
            <CardHeader>
                <CardTitle>{label} por día</CardTitle>
                <CardDescription>
                    Últimos {days.length} días: {money.format(total)} · promedio{' '}
                    {money.format(total / days.length)} al día
                </CardDescription>
                <CardAction className="flex items-center gap-1">
                    <div
                        role="group"
                        aria-label="Qué graficar"
                        className="flex rounded-lg border p-0.5"
                    >
                        {MEASURES.map((m) => (
                            <Button
                                key={m.value}
                                size="xs"
                                variant={
                                    measure === m.value ? 'secondary' : 'ghost'
                                }
                                aria-pressed={measure === m.value}
                                onClick={() => setMeasure(m.value)}
                            >
                                {m.label}
                            </Button>
                        ))}
                    </div>
                    <Button
                        size="icon-sm"
                        variant={table ? 'secondary' : 'ghost'}
                        aria-pressed={table}
                        aria-label="Ver como tabla"
                        title="Ver como tabla"
                        onClick={() => setTable((t) => !t)}
                    >
                        <Table2 />
                    </Button>
                </CardAction>
            </CardHeader>
            <CardContent className="pt-6">
                <DailyChart
                    days={days}
                    measure={measure}
                    measureLabel={label}
                    table={table}
                />
            </CardContent>
        </Card>
    );
}

function PipelineCard({ pipeline }) {
    const total = pipeline.reduce((sum, s) => sum + s.orders, 0);
    return (
        <Card>
            <CardHeader>
                <CardTitle>Órdenes en curso</CardTitle>
                <CardDescription>
                    {total} sin finalizar, por estado
                </CardDescription>
            </CardHeader>
            <CardContent>
                <BarList
                    label="Órdenes en curso por estado"
                    emptyText="No hay órdenes en curso."
                    rows={pipeline.map((s) => ({
                        key: s.id,
                        label: s.name,
                        value: s.orders,
                        display: s.orders,
                        href: `/orders?order_status_id=${s.id}`,
                    }))}
                />
            </CardContent>
        </Card>
    );
}

function RecentOrdersCard({ orders, className }) {
    const navigate = useNavigate();
    return (
        <Card className={className}>
            <CardHeader>
                <CardTitle>Últimas órdenes</CardTitle>
                <CardDescription>Las más recientes registradas</CardDescription>
                <CardAction>
                    <LinkButton to="/orders" variant="ghost" size="sm">
                        Ver todas
                        <ArrowRight />
                    </LinkButton>
                </CardAction>
            </CardHeader>
            <CardContent>
                {orders.length === 0 ? (
                    <p className="py-6 text-center text-sm text-muted-foreground">
                        Aún no hay órdenes.{' '}
                        <Link to="/orders/new" className="underline">
                            Crea la primera
                        </Link>
                        .
                    </p>
                ) : (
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
                                <TableHead className="text-right">
                                    Saldo
                                </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {orders.map((order) => {
                                const b = orderBalance(order);
                                const href = `/orders/${order.id}`;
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
                                        <TableCell className="max-w-48 truncate">
                                            {customerName(order.customer)}
                                        </TableCell>
                                        <TableCell className="hidden md:table-cell">
                                            <Badge variant="outline">
                                                {order.status?.name}
                                            </Badge>
                                        </TableCell>
                                        <TableCell className="text-right tabular-nums">
                                            {money.format(b.total)}
                                        </TableCell>
                                        <TableCell className="text-right tabular-nums">
                                            {b.isPaid ? (
                                                <Badge variant="secondary">
                                                    Pagada
                                                </Badge>
                                            ) : (
                                                money.format(b.balance)
                                            )}
                                        </TableCell>
                                    </TableRow>
                                );
                            })}
                        </TableBody>
                    </Table>
                )}
            </CardContent>
        </Card>
    );
}

function DeliveriesCard({ deliveries, today }) {
    return (
        <Card>
            <CardHeader>
                <CardTitle className="flex items-center gap-2">
                    <Truck className="size-4" />
                    Próximas entregas
                </CardTitle>
                <CardDescription>Hoy y los siguientes 6 días</CardDescription>
            </CardHeader>
            <CardContent>
                {deliveries.length === 0 ? (
                    <p className="py-6 text-center text-sm text-muted-foreground">
                        No hay entregas programadas.
                    </p>
                ) : (
                    <ul aria-label="Próximas entregas" className="grid gap-3">
                        {deliveries.map((d) => (
                            <li key={d.id}>
                                <Link
                                    to={`/orders/${d.order_id}`}
                                    className="-mx-2 grid gap-0.5 rounded-lg px-2 py-1.5 text-sm hover:bg-muted"
                                >
                                    <span className="flex items-center justify-between gap-2">
                                        <span className="flex items-center gap-1.5 font-medium">
                                            <CalendarClock className="size-3.5 text-muted-foreground" />
                                            {formatDateTime(
                                                d.delivery_datetime
                                            )}
                                        </span>
                                        {d.delivery_datetime.startsWith(
                                            today
                                        ) && <Badge>Hoy</Badge>}
                                    </span>
                                    <span className="truncate">
                                        #{d.order_id} ·{' '}
                                        {customerName(d.order?.customer)}
                                    </span>
                                    <span
                                        className={cn(
                                            'truncate text-xs text-muted-foreground'
                                        )}
                                    >
                                        {d.station?.name}
                                        {d.station && (
                                            <>
                                                {' · '}
                                                <StationMeta
                                                    station={d.station}
                                                />
                                            </>
                                        )}
                                    </span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                )}
            </CardContent>
        </Card>
    );
}
