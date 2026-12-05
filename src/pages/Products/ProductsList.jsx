import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import LinkButton from '@/components/LinkButton';
import {
    Eye,
    EyeOff,
    Package,
    Pencil,
    Plus,
    Ruler,
    Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { categoriesApi, productsApi } from '@/api/resource';
import ConfirmDialog from '@/components/ConfirmDialog';
import ListState from '@/components/ListState';
import ProductThumb from './ProductThumb';
import PageHeader from '@/components/PageHeader';
import RowActions from '@/components/RowActions';
import SearchInput from '@/components/SearchInput';
import { Badge } from '@/components/ui/badge';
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
import { errorMessage } from '@/lib/errors';
import { formatMoney, margin, matches, percent } from '@/lib/format';

const STATUS_FILTERS = [
    { value: 'all', label: 'Todos' },
    { value: 'active', label: 'Activos' },
    { value: 'inactive', label: 'Inactivos' },
];

export default function ProductsList() {
    const navigate = useNavigate();
    const products = productsApi.useList();
    const categories = categoriesApi.useList({ all: 1 });
    const patchProduct = productsApi.usePatch();
    const deleteProduct = productsApi.useDelete();

    const [search, setSearch] = useState('');
    const [categoryId, setCategoryId] = useState('all');
    const [status, setStatus] = useState('all');
    const [toDelete, setToDelete] = useState(null);

    const categoryItems = [
        { value: 'all', label: 'Todas las categorías' },
        ...(categories.data ?? []).map((c) => ({ value: c.id, label: c.name })),
    ];

    const rows = (products.data ?? []).filter(
        (p) =>
            matches(search, p.name, p.sku) &&
            (categoryId === 'all' || p.product_category_id === categoryId) &&
            (status === 'all' || p.is_active === (status === 'active'))
    );
    const filtering = search || categoryId !== 'all' || status !== 'all';

    const toggleActive = (p) =>
        patchProduct.mutate(
            { id: p.id, is_active: !p.is_active },
            {
                onSuccess: () =>
                    toast.success(
                        `${p.name} ${p.is_active ? 'desactivado' : 'activado'}.`
                    ),
                onError: (e) => toast.error(errorMessage(e)),
            }
        );

    const confirmDelete = () =>
        deleteProduct.mutate(toDelete.id, {
            onSuccess: () => toast.success(`${toDelete.name} eliminado.`),
            onError: (e) => toast.error(errorMessage(e)),
            onSettled: () => setToDelete(null),
        });

    const newButton = (
        <LinkButton to="/products/new">
            <Plus />
            Nuevo producto
        </LinkButton>
    );

    return (
        <div className="mx-auto max-w-6xl">
            <PageHeader
                title="Catálogo"
                description={
                    products.data
                        ? `${products.data.length} productos`
                        : undefined
                }
                actions={newButton}
            />

            <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                <SearchInput
                    placeholder="Buscar por nombre o SKU"
                    aria-label="Buscar productos"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                />
                <Select
                    items={categoryItems}
                    value={categoryId}
                    onValueChange={setCategoryId}
                >
                    <SelectTrigger
                        className="w-full sm:w-56"
                        aria-label="Filtrar por categoría"
                    >
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        {categoryItems.map((c) => (
                            <SelectItem key={c.value} value={c.value}>
                                {c.label}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
                <Select
                    items={STATUS_FILTERS}
                    value={status}
                    onValueChange={setStatus}
                >
                    <SelectTrigger
                        className="w-full sm:w-36"
                        aria-label="Filtrar por estado"
                    >
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        {STATUS_FILTERS.map((s) => (
                            <SelectItem key={s.value} value={s.value}>
                                {s.label}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </div>

            <ListState
                query={products}
                isEmpty={rows.length === 0}
                emptyIcon={Package}
                emptyTitle={
                    filtering ? 'Sin resultados' : 'Aún no hay productos'
                }
                emptyDescription={
                    filtering
                        ? 'Ningún producto coincide con los filtros.'
                        : 'Agrega tu primer producto al catálogo.'
                }
                emptyAction={!filtering && newButton}
            >
                <div className="rounded-xl border">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Producto</TableHead>
                                <TableHead className="hidden md:table-cell">
                                    Categoría
                                </TableHead>
                                <TableHead className="text-right">
                                    Precio
                                </TableHead>
                                <TableHead className="hidden text-right lg:table-cell">
                                    Costo
                                </TableHead>
                                <TableHead className="hidden text-right lg:table-cell">
                                    Margen
                                </TableHead>
                                <TableHead className="hidden sm:table-cell">
                                    Estado
                                </TableHead>
                                <TableHead className="w-12">
                                    <span className="sr-only">Acciones</span>
                                </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {rows.map((p) => {
                                const m = margin(p.price, p.cost);
                                return (
                                    <TableRow
                                        key={p.id}
                                        className={
                                            p.is_active ? '' : 'opacity-60'
                                        }
                                    >
                                        <TableCell className="max-w-72">
                                            <div className="flex items-center gap-3">
                                                <ProductThumb product={p} />
                                                <div className="min-w-0">
                                                    <Link
                                                        to={`/products/${p.id}/edit`}
                                                        className="block truncate font-medium hover:underline"
                                                    >
                                                        {p.name}
                                                    </Link>
                                                    <div className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
                                                        <span className="truncate">
                                                            {[
                                                                p.sku,
                                                                p.unit?.name,
                                                            ]
                                                                .filter(Boolean)
                                                                .join(' · ')}
                                                        </span>
                                                        {p.requires_dimensions && (
                                                            <Badge
                                                                variant="outline"
                                                                className="shrink-0"
                                                                title="En las órdenes pide ancho y alto y cobra por m²"
                                                            >
                                                                <Ruler />
                                                                Por medidas
                                                            </Badge>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        </TableCell>
                                        <TableCell className="hidden md:table-cell">
                                            {p.category?.name ?? '—'}
                                        </TableCell>
                                        <TableCell className="text-right tabular-nums">
                                            {formatMoney(p.price)}
                                        </TableCell>
                                        <TableCell className="hidden text-right tabular-nums text-muted-foreground lg:table-cell">
                                            {formatMoney(p.cost)}
                                        </TableCell>
                                        <TableCell
                                            className={`hidden text-right tabular-nums lg:table-cell ${
                                                m != null && m < 0
                                                    ? 'text-destructive'
                                                    : ''
                                            }`}
                                        >
                                            {m == null
                                                ? '—'
                                                : percent.format(m)}
                                        </TableCell>
                                        <TableCell className="hidden sm:table-cell">
                                            <Badge
                                                variant={
                                                    p.is_active
                                                        ? 'secondary'
                                                        : 'outline'
                                                }
                                            >
                                                {p.is_active
                                                    ? 'Activo'
                                                    : 'Inactivo'}
                                            </Badge>
                                        </TableCell>
                                        <TableCell>
                                            <RowActions
                                                label={p.name}
                                                actions={[
                                                    {
                                                        label: 'Editar',
                                                        icon: Pencil,
                                                        onClick: () =>
                                                            navigate(
                                                                `/products/${p.id}/edit`
                                                            ),
                                                    },
                                                    {
                                                        label: p.is_active
                                                            ? 'Desactivar'
                                                            : 'Activar',
                                                        icon: p.is_active
                                                            ? EyeOff
                                                            : Eye,
                                                        onClick: () =>
                                                            toggleActive(p),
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
                                );
                            })}
                        </TableBody>
                    </Table>
                </div>
            </ListState>

            <ConfirmDialog
                open={!!toDelete}
                onOpenChange={(open) => !open && setToDelete(null)}
                title={toDelete ? `¿Eliminar ${toDelete.name}?` : ''}
                description="Esta acción no se puede deshacer. Si el producto ya está en cotizaciones, no se podrá eliminar; en ese caso desactívalo."
                pending={deleteProduct.isPending}
                onConfirm={confirmDelete}
            />
        </div>
    );
}
