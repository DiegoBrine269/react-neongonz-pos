import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Pencil, Plus, Ruler, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { z } from 'zod';
import { unitsApi } from '@/api/resource';
import ConfirmDialog from '@/components/ConfirmDialog';
import FormDialog from '@/components/FormDialog';
import ListState from '@/components/ListState';
import PageHeader from '@/components/PageHeader';
import RowActions from '@/components/RowActions';
import { Button } from '@/components/ui/button';
import {
    Field,
    FieldDescription,
    FieldError,
    FieldGroup,
    FieldLabel,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { applyServerErrors, errorMessage } from '@/lib/errors';

// Campos de la tabla units
const schema = z.object({
    name: z.string().trim().min(1, 'Escribe el nombre').max(255),
    symbol: z
        .string()
        .trim()
        .min(1, 'Escribe el símbolo')
        .max(20, 'Máximo 20 caracteres'),
});

export default function Units() {
    const units = unitsApi.useList();
    const deleteUnit = unitsApi.useDelete();
    // undefined = cerrado, null = nueva, objeto = editar
    const [editing, setEditing] = useState(undefined);
    const [toDelete, setToDelete] = useState(null);

    const rows = units.data ?? [];

    const confirmDelete = () =>
        deleteUnit.mutate(toDelete.id, {
            onSuccess: () => toast.success(`${toDelete.name} eliminada.`),
            onError: (e) => toast.error(errorMessage(e)),
            onSettled: () => setToDelete(null),
        });

    const newButton = (
        <Button onClick={() => setEditing(null)}>
            <Plus />
            Nueva unidad
        </Button>
    );

    return (
        <div className="mx-auto max-w-4xl">
            <PageHeader
                title="Unidades de medida"
                description="Cómo se vende cada producto: pieza, metro, m²…"
                actions={newButton}
            />

            <ListState
                query={units}
                isEmpty={rows.length === 0}
                emptyIcon={Ruler}
                emptyTitle="Aún no hay unidades"
                emptyDescription="Crea una para poder dar de alta productos."
                emptyAction={newButton}
            >
                <div className="rounded-xl border">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Nombre</TableHead>
                                <TableHead>Símbolo</TableHead>
                                <TableHead className="text-right">
                                    Productos
                                </TableHead>
                                <TableHead className="w-12">
                                    <span className="sr-only">Acciones</span>
                                </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {rows.map((u) => (
                                <TableRow key={u.id}>
                                    <TableCell>
                                        <button
                                            type="button"
                                            onClick={() => setEditing(u)}
                                            className="text-left font-medium hover:underline"
                                        >
                                            {u.name}
                                        </button>
                                    </TableCell>
                                    <TableCell className="font-mono text-muted-foreground">
                                        {u.symbol}
                                    </TableCell>
                                    <TableCell className="text-right tabular-nums">
                                        {u.products_count}
                                    </TableCell>
                                    <TableCell>
                                        <RowActions
                                            label={u.name}
                                            actions={[
                                                {
                                                    label: 'Editar',
                                                    icon: Pencil,
                                                    onClick: () =>
                                                        setEditing(u),
                                                },
                                                {
                                                    label: 'Eliminar',
                                                    icon: Trash2,
                                                    destructive: true,
                                                    separatorBefore: true,
                                                    onClick: () =>
                                                        setToDelete(u),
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

            {editing !== undefined && (
                <UnitDialog
                    unit={editing}
                    onClose={() => setEditing(undefined)}
                />
            )}

            <ConfirmDialog
                open={!!toDelete}
                onOpenChange={(open) => !open && setToDelete(null)}
                title={toDelete ? `¿Eliminar ${toDelete.name}?` : ''}
                description={
                    toDelete?.products_count
                        ? `La usan ${toDelete.products_count} productos, así que no se podrá eliminar.`
                        : 'Esta acción no se puede deshacer.'
                }
                pending={deleteUnit.isPending}
                onConfirm={confirmDelete}
            />
        </div>
    );
}

function UnitDialog({ unit, onClose }) {
    const save = unitsApi.useSave();
    const {
        register,
        handleSubmit,
        setError,
        formState: { errors, isSubmitting },
    } = useForm({
        resolver: zodResolver(schema),
        defaultValues: { name: unit?.name ?? '', symbol: unit?.symbol ?? '' },
    });

    const onSubmit = async (values) => {
        try {
            const saved = await save.mutateAsync({ id: unit?.id, ...values });
            toast.success(
                unit ? 'Unidad actualizada.' : `${saved.name} creada.`
            );
            onClose();
        } catch (e) {
            if (!applyServerErrors(e, setError)) {
                toast.error(errorMessage(e, 'No se pudo guardar la unidad.'));
            }
        }
    };

    return (
        <FormDialog
            open
            onOpenChange={(open) => !open && onClose()}
            title={unit ? 'Editar unidad' : 'Nueva unidad'}
            onSubmit={handleSubmit(onSubmit)}
            submitting={isSubmitting}
            submitLabel={unit ? 'Guardar cambios' : 'Crear unidad'}
        >
            <FieldGroup className="grid grid-cols-[1fr_8rem] gap-4">
                <Field data-invalid={!!errors.name}>
                    <FieldLabel htmlFor="unit-name">Nombre</FieldLabel>
                    <Input
                        id="unit-name"
                        autoFocus
                        placeholder="Metro cuadrado"
                        aria-invalid={!!errors.name}
                        {...register('name')}
                    />
                    <FieldError errors={[errors.name]} />
                </Field>
                <Field data-invalid={!!errors.symbol}>
                    <FieldLabel htmlFor="unit-symbol">Símbolo</FieldLabel>
                    <Input
                        id="unit-symbol"
                        placeholder="m²"
                        aria-invalid={!!errors.symbol}
                        {...register('symbol')}
                    />
                    <FieldError errors={[errors.symbol]} />
                </Field>
                {unit?.products_count > 0 && (
                    <FieldDescription className="col-span-2">
                        La usan {unit.products_count} productos; el cambio se
                        verá en todos.
                    </FieldDescription>
                )}
            </FieldGroup>
        </FormDialog>
    );
}
