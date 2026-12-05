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

/**
 * Agrega un producto a una orden guardada. Manda las partidas actuales sin
 * cambios más la nueva (ver orderItems.js); el backend recalcula el total.
 */
export default function AddItemDialog({ order, onClose }) {
    const products = productsApi.useList();
    const save = useSaveOrderItems();
    const productList = (products.data ?? []).filter(
        (p) => p.is_active !== false
    );
    const items = order.items ?? [];

    const {
        control,
        register,
        handleSubmit,
        setValue,
        setError,
        formState: { errors, isSubmitting },
    } = useForm({
        resolver: zodResolver(orderItemSchema),
        defaultValues: emptyItem,
    });
    const item = useWatch({ control });
    const byArea = !!item.requires_dimensions;

    const onSubmit = async (values) => {
        const product = productList.find((p) => p.id === values.product_id);
        try {
            const saved = await save.mutateAsync({
                orderId: order.id,
                items: [
                    ...items.map(savedItemPayload),
                    {
                        product_id: values.product_id,
                        quantity: values.quantity,
                        unit_price: values.unit_price,
                        notes: values.notes,
                        artwork_file: values.artwork_file?.[0],
                        ...(byArea && {
                            width: values.width,
                            height: values.height,
                        }),
                    },
                ],
            });
            toast.success(
                `Se agregó ${product?.name ?? 'el producto'}. Nuevo total: ${money.format(Number(saved.total))}.`
            );
            onClose();
        } catch (e) {
            const serverErrors =
                e?.response?.status === 422 && e.response.data?.errors;
            if (!serverErrors) {
                toast.error(errorMessage(e, 'No se pudo agregar el producto.'));
                return;
            }
            // "items.N.campo" de la partida nueva → su campo; lo demás, en un toast
            const prefix = `items.${items.length}.`;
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
            title="Agregar producto"
            description="Se suma al total de la orden y se actualiza el PDF."
            onSubmit={handleSubmit(onSubmit)}
            submitting={isSubmitting}
            submitLabel="Agregar"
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
                        Opcional. Imagen, PDF o vector.
                    </FieldDescription>
                    <FieldError errors={[errors.artwork_file]} />
                </Field>

                <div className="flex items-baseline justify-between text-sm sm:col-span-2">
                    <span className="text-muted-foreground">Subtotal</span>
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
