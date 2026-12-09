import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { useSaveOrderItems } from '@/api/orders';
import { productsApi } from '@/api/resource';
import FormDialog from '@/components/FormDialog';
import {
    Combobox,
    ComboboxContent,
    ComboboxEmpty,
    ComboboxInput,
    ComboboxItem,
    ComboboxList,
} from '@/components/ui/combobox';
import {
    Field,
    FieldDescription,
    FieldError,
    FieldGroup,
    FieldLabel,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { errorMessage } from '@/lib/errors';
import { money } from '@/lib/format';
import {
    emptyItem,
    hasDimensions,
    itemExactSubtotal,
    itemSubtotal,
    orderItemSchema,
} from '@/pages/Sales/orderSchema';
import { savedItemPayload } from './orderItems';

const FORM_FIELDS = [
    'product_id',
    'quantity',
    'width',
    'height',
    'unit_price',
    'notes',
    'artwork_file',
];

/** Partida guardada → valores del formulario. */
function toFormValues(item) {
    // Si conserva su producto, el backend la cobra como se guardó (con o sin
    // medidas), aunque el producto haya cambiado: igual aquí.
    const byArea = hasDimensions(item);
    return {
        ...emptyItem,
        product_id: item.product_id,
        requires_dimensions: byArea,
        quantity: Number(item.quantity),
        width: byArea ? Number(item.width) : 0,
        height: byArea ? Number(item.height) : 0,
        unit_price: Number(item.unit_price),
        notes: item.notes ?? '',
    };
}

/**
 * Agrega un producto a una orden guardada o, con `item`, edita esa partida
 * (producto, medidas, cantidad, precio, notas o archivo de arte). Manda la lista
 * completa de partidas (ver orderItems.js): las demás sin cambios y esta nueva
 * o con su `id`. El backend recalcula subtotales y total y regenera el PDF.
 */
export default function ItemDialog({ order, item: editing, onClose }) {
    const isEdit = !!editing;
    const products = productsApi.useList();
    const save = useSaveOrderItems();
    // Los desactivados no se ofrecen, salvo el que ya tiene la partida
    const productList = (products.data ?? []).filter(
        (p) => p.is_active !== false || p.id === editing?.product_id
    );
    const items = order.items ?? [];
    // Posición de la partida en la lista que se manda (para los errores 422)
    const index = isEdit
        ? items.findIndex((i) => i.id === editing.id)
        : items.length;

    const {
        control,
        register,
        handleSubmit,
        setValue,
        setError,
        formState: { errors, isSubmitting },
    } = useForm({
        resolver: zodResolver(orderItemSchema),
        defaultValues: isEdit ? toFormValues(editing) : emptyItem,
    });
    const item = useWatch({ control });
    const byArea = !!item.requires_dimensions;

    const onSubmit = async (values) => {
        const product = productList.find((p) => p.id === values.product_id);
        const payload = {
            ...(isEdit && { id: editing.id }),
            product_id: values.product_id,
            quantity: values.quantity,
            unit_price: values.unit_price,
            notes: values.notes,
            artwork_file: values.artwork_file?.[0],
            ...(byArea && { width: values.width, height: values.height }),
        };
        const list = items.map(savedItemPayload);
        if (isEdit) list[index] = payload;
        else list.push(payload);

        try {
            const saved = await save.mutateAsync({
                orderId: order.id,
                items: list,
            });
            const name = product?.name ?? 'el producto';
            toast.success(
                `${isEdit ? `Se actualizó ${name}` : `Se agregó ${name}`}. Nuevo total: ${money.format(Number(saved.total))}.`
            );
            onClose();
        } catch (e) {
            const serverErrors =
                e?.response?.status === 422 && e.response.data?.errors;
            if (!serverErrors) {
                toast.error(
                    errorMessage(
                        e,
                        isEdit
                            ? 'No se pudo guardar el producto.'
                            : 'No se pudo agregar el producto.'
                    )
                );
                return;
            }
            // "items.N.campo" de esta partida → su campo; lo demás, en un toast
            const prefix = `items.${index}.`;
            Object.entries(serverErrors).forEach(([key, [message]]) => {
                const field = key.startsWith(prefix)
                    ? key.slice(prefix.length)
                    : null;
                if (FORM_FIELDS.includes(field)) setError(field, { message });
                else toast.error(message);
            });
        }
    };

    return (
        <FormDialog
            open
            onOpenChange={(open) => !open && onClose()}
            title={isEdit ? 'Editar producto' : 'Agregar producto'}
            description={
                isEdit
                    ? 'Se recalcula el total de la orden y se actualiza el PDF.'
                    : 'Se suma al total de la orden y se actualiza el PDF.'
            }
            onSubmit={handleSubmit(onSubmit)}
            submitting={isSubmitting}
            submitLabel={isEdit ? 'Guardar cambios' : 'Agregar'}
        >
            <FieldGroup className="grid gap-4 sm:grid-cols-2">
                <Field
                    className="sm:col-span-2"
                    data-invalid={!!errors.product_id}
                >
                    <FieldLabel htmlFor="add-item-product">Producto</FieldLabel>
                    <Controller
                        control={control}
                        name="product_id"
                        render={({ field }) => (
                            <Combobox
                                items={productList}
                                itemToStringLabel={(p) => p.name}
                                isItemEqualToValue={(a, b) => a?.id === b?.id}
                                value={
                                    productList.find(
                                        (p) => p.id === field.value
                                    ) ?? null
                                }
                                onValueChange={(p) => {
                                    field.onChange(p?.id ?? null);
                                    // De vuelta al producto que ya tenía: sus valores guardados
                                    if (
                                        isEdit &&
                                        p?.id === editing.product_id
                                    ) {
                                        const saved = toFormValues(editing);
                                        [
                                            'requires_dimensions',
                                            'width',
                                            'height',
                                            'unit_price',
                                        ].forEach((k) => setValue(k, saved[k]));
                                        return;
                                    }
                                    setValue(
                                        'requires_dimensions',
                                        !!p?.requires_dimensions
                                    );
                                    // Si pide medidas, empiezan vacías
                                    if (p?.requires_dimensions) {
                                        setValue('width', '');
                                        setValue('height', '');
                                    }
                                    // Precio sugerido del catálogo
                                    setValue(
                                        'unit_price',
                                        Number(p?.price ?? 0)
                                    );
                                }}
                            >
                                <ComboboxInput
                                    id="add-item-product"
                                    className="w-full"
                                    placeholder={
                                        products.isLoading
                                            ? 'Cargando productos…'
                                            : 'Busca por nombre'
                                    }
                                    disabled={products.isError}
                                    aria-invalid={!!errors.product_id}
                                    onBlur={field.onBlur}
                                />
                                <ComboboxContent>
                                    <ComboboxEmpty>
                                        Sin resultados.
                                    </ComboboxEmpty>
                                    <ComboboxList>
                                        {(p) => (
                                            <ComboboxItem key={p.id} value={p}>
                                                <span className="flex-1">
                                                    {p.name}
                                                </span>
                                                {p.price != null && (
                                                    <span className="text-xs text-muted-foreground">
                                                        {money.format(p.price)}
                                                    </span>
                                                )}
                                            </ComboboxItem>
                                        )}
                                    </ComboboxList>
                                </ComboboxContent>
                            </Combobox>
                        )}
                    />
                    {products.isError && (
                        <FieldDescription className="text-destructive">
                            No se pudieron cargar los productos.
                        </FieldDescription>
                    )}
                    <FieldError errors={[errors.product_id]} />
                </Field>

                {byArea && (
                    <>
                        <NumberInput
                            id="width"
                            label="Ancho (cm)"
                            error={errors.width}
                            {...register('width', { valueAsNumber: true })}
                        />
                        <NumberInput
                            id="height"
                            label="Alto (cm)"
                            error={errors.height}
                            {...register('height', { valueAsNumber: true })}
                        />
                    </>
                )}
                <NumberInput
                    id="quantity"
                    label="Cantidad"
                    error={errors.quantity}
                    {...register('quantity', { valueAsNumber: true })}
                />
                <NumberInput
                    id="unit_price"
                    label={byArea ? 'Precio por m²' : 'Precio unitario'}
                    error={errors.unit_price}
                    {...register('unit_price', { valueAsNumber: true })}
                />

                <Field className="sm:col-span-2" data-invalid={!!errors.notes}>
                    <FieldLabel htmlFor="add-item-notes">Notas</FieldLabel>
                    <Textarea
                        id="add-item-notes"
                        rows={2}
                        placeholder="Color, tipografía, montaje…"
                        aria-invalid={!!errors.notes}
                        {...register('notes')}
                    />
                    <FieldError errors={[errors.notes]} />
                </Field>

                <Field
                    className="sm:col-span-2"
                    data-invalid={!!errors.artwork_file}
                >
                    <FieldLabel htmlFor="add-item-artwork">
                        Archivo de arte
                    </FieldLabel>
                    <Input
                        id="add-item-artwork"
                        type="file"
                        accept="image/*,.pdf,.ai,.svg,.eps,.cdr"
                        {...register('artwork_file')}
                    />
                    <FieldDescription>
                        {editing?.artwork_url
                            ? 'Ya tiene un archivo de arte: sube otro solo si quieres reemplazarlo.'
                            : 'Opcional. Imagen, PDF o vector.'}
                    </FieldDescription>
                    <FieldError errors={[errors.artwork_file]} />
                </Field>

                <div className="flex items-baseline justify-between gap-2 text-sm sm:col-span-2">
                    <span className="text-muted-foreground">
                        Subtotal
                        {itemExactSubtotal(item) !== itemSubtotal(item) &&
                            ` (${money.format(itemExactSubtotal(item))}, redondeado al múltiplo de $5)`}
                    </span>
                    <span className="font-semibold tabular-nums">
                        {money.format(itemSubtotal(item))}
                    </span>
                </div>
            </FieldGroup>
        </FormDialog>
    );
}

function NumberInput({ id, label, error, ...inputProps }) {
    return (
        <Field data-invalid={!!error}>
            <FieldLabel htmlFor={`add-item-${id}`}>{label}</FieldLabel>
            <Input
                id={`add-item-${id}`}
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                aria-invalid={!!error}
                className="tabular-nums"
                {...inputProps}
            />
            <FieldError errors={[error]} />
        </Field>
    );
}
