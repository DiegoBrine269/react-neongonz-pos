import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, Pencil, Plus, Tags, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { z } from 'zod';
import { categoriesApi } from '@/api/resource';
import ConfirmDialog from '@/components/ConfirmDialog';
import FormDialog from '@/components/FormDialog';
import ListState from '@/components/ListState';
import PageHeader from '@/components/PageHeader';
import RowActions from '@/components/RowActions';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Field,
    FieldContent,
    FieldDescription,
    FieldError,
    FieldGroup,
    FieldLabel,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { applyServerErrors, errorMessage } from '@/lib/errors';

// Campos de la tabla product_categories
const schema = z.object({
    name: z.string().trim().min(1, 'Escribe el nombre').max(255),
    description: z
        .string()
        .trim()
        .max(255, 'Máximo 255 caracteres')
        .transform((v) => v || null),
    is_active: z.boolean(),
});

export default function Categories() {
    const categories = categoriesApi.useList({ all: 1 });
    const patchCategory = categoriesApi.usePatch();
    const deleteCategory = categoriesApi.useDelete();
    // undefined = cerrado, null = nueva, objeto = editar
    const [editing, setEditing] = useState(undefined);
    const [toDelete, setToDelete] = useState(null);

    const rows = categories.data ?? [];

    const toggleActive = (c) =>
        patchCategory.mutate(
            { id: c.id, is_active: !c.is_active },
            {
                onSuccess: () =>
                    toast.success(
                        `${c.name} ${c.is_active ? 'desactivada' : 'activada'}.`
                    ),
                onError: (e) => toast.error(errorMessage(e)),
            }
        );

    const confirmDelete = () =>
        deleteCategory.mutate(toDelete.id, {
            onSuccess: () => toast.success(`${toDelete.name} eliminada.`),
            onError: (e) => toast.error(errorMessage(e)),
            onSettled: () => setToDelete(null),
        });

    const newButton = (
        <Button onClick={() => setEditing(null)}>
            <Plus />
            Nueva categoría
        </Button>
    );

    return (
        <div className="mx-auto max-w-4xl">
            <PageHeader
                title="Categorías"
                description="Agrupa los productos del catálogo."
                actions={newButton}
            />

            <ListState
                query={categories}
                isEmpty={rows.length === 0}
                emptyIcon={Tags}
                emptyTitle="Aún no hay categorías"
                emptyDescription="Crea una para poder dar de alta productos."
                emptyAction={newButton}
            >
                <div className="rounded-xl border">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Nombre</TableHead>
                                <TableHead className="text-right">
                                    Productos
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
                            {rows.map((c) => (
                                <TableRow
                                    key={c.id}
                                    className={c.is_active ? '' : 'opacity-60'}
                                >
                                    <TableCell className="max-w-80">
                                        <button
                                            type="button"
                                            onClick={() => setEditing(c)}
                                            className="block max-w-full truncate text-left font-medium hover:underline"
                                        >
                                            {c.name}
                                        </button>
                                        {c.description && (
                                            <div className="truncate text-xs text-muted-foreground">
                                                {c.description}
                                            </div>
                                        )}
                                    </TableCell>
                                    <TableCell className="text-right tabular-nums">
                                        {c.products_count}
                                    </TableCell>
                                    <TableCell className="hidden sm:table-cell">
                                        <Badge
                                            variant={
                                                c.is_active
                                                    ? 'secondary'
                                                    : 'outline'
                                            }
                                        >
                                            {c.is_active
                                                ? 'Activa'
                                                : 'Inactiva'}
                                        </Badge>
                                    </TableCell>
                                    <TableCell>
                                        <RowActions
                                            label={c.name}
                                            actions={[
                                                {
                                                    label: 'Editar',
                                                    icon: Pencil,
                                                    onClick: () =>
                                                        setEditing(c),
                                                },
                                                {
                                                    label: c.is_active
                                                        ? 'Desactivar'
                                                        : 'Activar',
                                                    icon: c.is_active
                                                        ? EyeOff
                                                        : Eye,
                                                    onClick: () =>
                                                        toggleActive(c),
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

            {editing !== undefined && (
                <CategoryDialog
                    category={editing}
                    onClose={() => setEditing(undefined)}
                />
            )}

            <ConfirmDialog
                open={!!toDelete}
                onOpenChange={(open) => !open && setToDelete(null)}
                title={toDelete ? `¿Eliminar ${toDelete.name}?` : ''}
                description={
                    toDelete?.products_count
                        ? `Tiene ${toDelete.products_count} productos, así que no se podrá eliminar. Desactívala en su lugar.`
                        : 'Esta acción no se puede deshacer.'
                }
                pending={deleteCategory.isPending}
                onConfirm={confirmDelete}
            />
        </div>
    );
}

function CategoryDialog({ category, onClose }) {
    const save = categoriesApi.useSave();
    const {
        control,
        register,
        handleSubmit,
        setError,
        formState: { errors, isSubmitting },
    } = useForm({
        resolver: zodResolver(schema),
        defaultValues: {
            name: category?.name ?? '',
            description: category?.description ?? '',
            is_active: category?.is_active ?? true,
        },
    });

    const onSubmit = async (values) => {
        try {
            const saved = await save.mutateAsync({
                id: category?.id,
                ...values,
            });
            toast.success(
                category ? 'Categoría actualizada.' : `${saved.name} creada.`
            );
            onClose();
        } catch (e) {
            if (!applyServerErrors(e, setError)) {
                toast.error(
                    errorMessage(e, 'No se pudo guardar la categoría.')
                );
            }
        }
    };

    return (
        <FormDialog
            open
            onOpenChange={(open) => !open && onClose()}
            title={category ? 'Editar categoría' : 'Nueva categoría'}
            onSubmit={handleSubmit(onSubmit)}
            submitting={isSubmitting}
            submitLabel={category ? 'Guardar cambios' : 'Crear categoría'}
        >
            <FieldGroup>
                <Field data-invalid={!!errors.name}>
                    <FieldLabel htmlFor="category-name">Nombre</FieldLabel>
                    <Input
                        id="category-name"
                        autoFocus
                        aria-invalid={!!errors.name}
                        {...register('name')}
                    />
                    <FieldError errors={[errors.name]} />
                </Field>
                <Field data-invalid={!!errors.description}>
                    <FieldLabel htmlFor="category-description">
                        Descripción (opcional)
                    </FieldLabel>
                    <Textarea
                        id="category-description"
                        rows={2}
                        aria-invalid={!!errors.description}
                        {...register('description')}
                    />
                    <FieldError errors={[errors.description]} />
                </Field>
                <Controller
                    control={control}
                    name="is_active"
                    render={({ field }) => (
                        <Field orientation="horizontal">
                            <FieldContent>
                                <FieldLabel htmlFor="category-active">
                                    Activa
                                </FieldLabel>
                                <FieldDescription>
                                    Las inactivas no aparecen al crear
                                    productos.
                                </FieldDescription>
                            </FieldContent>
                            <Switch
                                id="category-active"
                                checked={field.value}
                                onCheckedChange={field.onChange}
                            />
                        </Field>
                    )}
                />
            </FieldGroup>
        </FormDialog>
    );
}
