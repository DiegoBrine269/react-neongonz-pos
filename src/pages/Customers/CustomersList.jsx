import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import LinkButton from '@/components/LinkButton';
import { Pencil, Plus, Trash2, Users } from 'lucide-react';
import { toast } from 'sonner';
import { customersApi } from '@/api/resource';
import ConfirmDialog from '@/components/ConfirmDialog';
import ListState from '@/components/ListState';
import PageHeader from '@/components/PageHeader';
import RowActions from '@/components/RowActions';
import SearchInput from '@/components/SearchInput';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { errorMessage } from '@/lib/errors';
import { customerName, matches } from '@/lib/format';

const fullName = customerName;

export default function CustomersList() {
    const navigate = useNavigate();
    const customers = customersApi.useList();
    const deleteCustomer = customersApi.useDelete();
    const [search, setSearch] = useState('');
    const [toDelete, setToDelete] = useState(null);

    const rows = (customers.data ?? []).filter((c) =>
        matches(search, fullName(c), c.email, c.phone)
    );

    const confirmDelete = () => {
        deleteCustomer.mutate(toDelete.id, {
            onSuccess: () => toast.success(`${fullName(toDelete)} eliminado.`),
            onError: (e) => toast.error(errorMessage(e)),
            onSettled: () => setToDelete(null),
        });
    };

    const newButton = (
        <LinkButton to="/customers/new">
            <Plus />
            Nuevo cliente
        </LinkButton>
    );

    return (
        <div className="mx-auto max-w-5xl">
            <PageHeader
                title="Clientes"
                description={
                    customers.data
                        ? `${customers.data.length} registrados`
                        : undefined
                }
                actions={newButton}
            />

            <div className="mb-4">
                <SearchInput
                    placeholder="Buscar por nombre, correo o teléfono"
                    aria-label="Buscar clientes"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                />
            </div>

            <ListState
                query={customers}
                isEmpty={rows.length === 0}
                emptyIcon={Users}
                emptyTitle={search ? 'Sin resultados' : 'Aún no hay clientes'}
                emptyDescription={
                    search
                        ? `Ningún cliente coincide con “${search}”.`
                        : 'Registra a tu primer cliente para poder cotizarle.'
                }
                emptyAction={!search && newButton}
            >
                <div className="rounded-xl border">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Nombre</TableHead>
                                <TableHead className="hidden sm:table-cell">
                                    Correo
                                </TableHead>
                                <TableHead className="hidden md:table-cell">
                                    Teléfono
                                </TableHead>
                                <TableHead className="w-12">
                                    <span className="sr-only">Acciones</span>
                                </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {rows.map((c) => (
                                <TableRow key={c.id}>
                                    <TableCell>
                                        <Link
                                            to={`/customers/${c.id}/edit`}
                                            className="font-medium hover:underline"
                                        >
                                            {fullName(c)}
                                        </Link>
                                        {/* En móvil el teléfono va debajo del nombre */}
                                        <div className="text-xs text-muted-foreground tabular-nums md:hidden">
                                            {c.phone}
                                        </div>
                                    </TableCell>
                                    <TableCell className="hidden text-muted-foreground sm:table-cell">
                                        {c.email || '—'}
                                    </TableCell>
                                    <TableCell className="hidden tabular-nums md:table-cell">
                                        {c.phone}
                                    </TableCell>
                                    <TableCell>
                                        <RowActions
                                            label={fullName(c)}
                                            actions={[
                                                {
                                                    label: 'Editar',
                                                    icon: Pencil,
                                                    onClick: () =>
                                                        navigate(
                                                            `/customers/${c.id}/edit`
                                                        ),
                                                },
                                                {
                                                    label: 'Eliminar',
                                                    icon: Trash2,
                                                    destructive: true,
                                                    separatorBefore: true,
                                                    onClick: () =>
                                                        setToDelete(c),
                                                },
                                            ]}
                                        />
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </div>
            </ListState>

            <ConfirmDialog
                open={!!toDelete}
                onOpenChange={(open) => !open && setToDelete(null)}
                title={toDelete ? `¿Eliminar a ${fullName(toDelete)}?` : ''}
                description="Esta acción no se puede deshacer. Si el cliente ya tiene cotizaciones, no se podrá eliminar."
                pending={deleteCustomer.isPending}
                onConfirm={confirmDelete}
            />
        </div>
    );
}
