import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Controller, useFieldArray, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { downloadInvoice } from '@/api/orders';
import { DatePicker } from '@/components/DatePicker';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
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
import {
    InputGroup,
    InputGroupAddon,
    InputGroupInput,
    InputGroupText,
} from '@/components/ui/input-group';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';
import { matchesCustomer } from '@/lib/format';
import {
    allowedStatusIds,
    chargedByArea,
    emptyDelivery,
    emptyItem,
    emptyPayment,
    itemArea,
    itemExactSubtotal,
    itemSubtotal,
    money,
    orderSchema,
    ORDER_STATUS,
    orderSummary,
    STATUS_WITHOUT_DEPOSIT,
    toFormData,
    today,
} from './orderSchema';
import InitialPaymentFields from './InitialPaymentFields';
import DeliveryFields from './DeliveryFields';

const area = new Intl.NumberFormat('es-MX', { maximumFractionDigits: 4 });
const qty = new Intl.NumberFormat('es-MX', { maximumFractionDigits: 2 });

/**
 * "0.24 m² × 2 × $1,500.00 =" o "2 × $76.00 = $152.00, redondeado a" cuando el
 * subtotal se sube al múltiplo de $5.
 */
function subtotalBreakdown(item) {
    const parts = [
        `${qty.format(Number(item?.quantity) || 0)}`,
        money.format(Number(item?.unit_price) || 0),
    ];
    const m2 = itemArea(item);
    if (m2 != null) parts.unshift(`${area.format(m2)} m²`);
    const exact = itemExactSubtotal(item);
    const rounded =
        exact !== itemSubtotal(item)
            ? ` ${money.format(exact)}, redondeado a`
            : '';
    return `${parts.join(' × ')} =${rounded}`;
}
import {
    useCreateOrder,
    useCustomers,
    useOrderStatuses,
    useProducts,
    useUnits,
} from './queries';

const customerLabel = (c) => `${c.first_name} ${c.last_name}`;

// Sin anticipo, la orden nace como "Pendiente de pago"
const emptyOrder = () => ({
    customer_id: null,
    order_date: today(),
    order_status_id: ORDER_STATUS.PENDING_PAYMENT,
    items: [emptyItem],
    payment: emptyPayment,
    delivery: emptyDelivery,
});

export default function NewOrderForm() {
    const customers = useCustomers();
    const products = useProducts();
    const units = useUnits();
    const statuses = useOrderStatuses();
    const createOrder = useCreateOrder();
    const [serverError, setServerError] = useState('');
    const [created, setCreated] = useState(null); // última cotización guardada

    const {
        control,
        register,
        handleSubmit,
        setValue,
        getValues,
        setError,
        clearErrors,
        reset,
        formState: { errors, isSubmitting },
    } = useForm({
        resolver: zodResolver(orderSchema),
        defaultValues: emptyOrder(),
    });

    // El estado depende del anticipo: sin él solo "Pendiente de pago";
    // con él, de "Por confirmar diseño" a "Finalizada".
    const withDeposit = !!useWatch({ control, name: 'payment.enabled' });
    const allowedIds = allowedStatusIds(withDeposit);
    const statusItems = (statuses.data ?? [])
        .filter((s) => allowedIds.includes(s.id))
        .map((s) => ({ value: s.id, label: s.name }));

    // Al activar o quitar el anticipo, si el estado elegido ya no se permite,
    // pasa al primero permitido.
    useEffect(() => {
        const ids = allowedStatusIds(withDeposit);
        if (!ids.includes(getValues('order_status_id'))) {
            setValue('order_status_id', ids[0]);
            clearErrors('order_status_id');
        }
    }, [withDeposit, getValues, setValue, clearErrors]);

    const { fields, append, remove } = useFieldArray({
        control,
        name: 'items',
    });

    const watchedItems = useWatch({ control, name: 'items' }) ?? [];
    const hasDelivery = useWatch({ control, name: 'delivery.enabled' });
    // Productos + cuota de entrega (si aplica); el backend lo recalcula igual
    const summary = orderSummary(watchedItems, hasDelivery);
    const total = summary.total;

    const productList = (products.data ?? []).filter(
        (p) => p.is_active !== false
    );
    const unitSymbol = (unitId) =>
        units.data?.find((u) => u.id === unitId)?.symbol ?? '';

    const onSubmit = async (values) => {
        setServerError('');
        setCreated(null);
        try {
            const order = await createOrder.mutateAsync(toFormData(values));
            setCreated(order);
            reset(emptyOrder());
            // PDF de la cotización; si falla, la cotización ya quedó guardada
            downloadInvoice(order.id).catch(() =>
                toast.error(
                    `La cotización #${order.id} se guardó, pero no se pudo descargar el PDF. Descárgalo desde el historial.`
                )
            );
        } catch (e) {
            const data = e.response?.data;
            if (e.response?.status === 422 && data?.errors) {
                // Las llaves de Laravel ("items.0.product_id") coinciden con
                // los nombres de los campos del formulario.
                Object.entries(data.errors).forEach(([field, messages]) =>
                    setError(field, { type: 'server', message: messages[0] })
                );
                setServerError('Revisa los campos marcados.');
            } else {
                setServerError(
                    data?.message || 'No se pudo guardar la cotización'
                );
            }
        }
    };

    return (
        <form
            onSubmit={handleSubmit(onSubmit)}
            className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start"
            noValidate
        >
            <div className="grid min-w-0 gap-6">
                {/* ---------- Datos generales (tabla orders) ---------- */}
                <Card>
                    <CardHeader>
                        <CardTitle>Datos generales</CardTitle>
                        <CardDescription>
                            Cliente, fecha y estado de la cotización.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <FieldGroup className="grid gap-4 sm:grid-cols-2">
                            <Field
                                className="sm:col-span-2"
                                data-invalid={!!errors.customer_id}
                            >
                                <FieldLabel htmlFor="customer_id">
                                    Cliente
                                </FieldLabel>
                                <Controller
                                    control={control}
                                    name="customer_id"
                                    render={({ field }) => (
                                        <Combobox
                                            items={customers.data ?? []}
                                            itemToStringLabel={customerLabel}
                                            // Por nombre o teléfono (ver matchesCustomer)
                                            filter={(c, query) =>
                                                matchesCustomer(query, c)
                                            }
                                            isItemEqualToValue={(a, b) =>
                                                a?.id === b?.id
                                            }
                                            value={
                                                customers.data?.find(
                                                    (c) => c.id === field.value
                                                ) ?? null
                                            }
                                            onValueChange={(c) =>
                                                field.onChange(c?.id ?? null)
                                            }
                                        >
                                            <ComboboxInput
                                                id="customer_id"
                                                className="w-full"
                                                placeholder={
                                                    customers.isLoading
                                                        ? 'Cargando clientes…'
                                                        : 'Busca por nombre o teléfono'
                                                }
                                                disabled={customers.isError}
                                                aria-invalid={
                                                    !!errors.customer_id
                                                }
                                                onBlur={field.onBlur}
                                            />
                                            <ComboboxContent>
                                                <ComboboxEmpty>
                                                    Sin resultados.
                                                </ComboboxEmpty>
                                                <ComboboxList>
                                                    {(c) => (
                                                        <ComboboxItem
                                                            key={c.id}
                                                            value={c}
                                                        >
                                                            <div className="flex flex-col">
                                                                <span>
                                                                    {customerLabel(
                                                                        c
                                                                    )}
                                                                </span>
                                                                <span className="text-xs text-muted-foreground">
                                                                    {[
                                                                        c.phone,
                                                                        c.email,
                                                                    ]
                                                                        .filter(
                                                                            Boolean
                                                                        )
                                                                        .join(
                                                                            ' · '
                                                                        )}
                                                                </span>
                                                            </div>
                                                        </ComboboxItem>
                                                    )}
                                                </ComboboxList>
                                            </ComboboxContent>
                                        </Combobox>
                                    )}
                                />
                                {customers.isError ? (
                                    <FieldDescription className="text-destructive">
                                        No se pudieron cargar los clientes.
                                    </FieldDescription>
                                ) : (
                                    <FieldDescription>
                                        ¿No existe?{' '}
                                        <Link
                                            to="/customers/new"
                                            className="text-primary hover:underline"
                                        >
                                            Registrar cliente
                                        </Link>
                                    </FieldDescription>
                                )}
                                <FieldError errors={[errors.customer_id]} />
                            </Field>

                            <Field data-invalid={!!errors.order_date}>
                                <FieldLabel htmlFor="order_date">
                                    Fecha
                                </FieldLabel>
                                <Controller
                                    control={control}
                                    name="order_date"
                                    render={({ field }) => (
                                        <DatePicker
                                            id="order_date"
                                            value={field.value}
                                            onChange={field.onChange}
                                            invalid={!!errors.order_date}
                                        />
                                    )}
                                />
                                <FieldError errors={[errors.order_date]} />
                            </Field>

                            <Field data-invalid={!!errors.order_status_id}>
                                <FieldLabel htmlFor="order_status_id">
                                    Estado
                                </FieldLabel>
                                <Controller
                                    control={control}
                                    name="order_status_id"
                                    render={({ field }) => (
                                        <Select
                                            items={statusItems}
                                            value={field.value}
                                            onValueChange={field.onChange}
                                            disabled={
                                                !withDeposit ||
                                                !statusItems.length
                                            }
                                        >
                                            <SelectTrigger
                                                id="order_status_id"
                                                className="w-full"
                                                aria-invalid={
                                                    !!errors.order_status_id
                                                }
                                            >
                                                <SelectValue
                                                    placeholder={
                                                        statuses.isLoading
                                                            ? 'Cargando…'
                                                            : 'Elige un estado'
                                                    }
                                                />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {statusItems.map((s) => (
                                                    <SelectItem
                                                        key={s.value}
                                                        value={s.value}
                                                    >
                                                        {s.label}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    )}
                                />
                                {statuses.isError ? (
                                    <FieldDescription className="text-destructive">
                                        No se pudieron cargar los estados.
                                    </FieldDescription>
                                ) : (
                                    !withDeposit && (
                                        <FieldDescription>
                                            {STATUS_WITHOUT_DEPOSIT} Registra un
                                            anticipo para elegir otro.
                                        </FieldDescription>
                                    )
                                )}
                                <FieldError errors={[errors.order_status_id]} />
                            </Field>
                        </FieldGroup>
                    </CardContent>
                </Card>

                {/* ---------- Productos (tabla order_items) ---------- */}
                <Card>
                    <CardHeader>
                        <CardTitle>Productos</CardTitle>
                        <CardDescription>
                            Agrega cada producto con sus medidas y precio.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="grid gap-4">
                        {products.isError && (
                            <p className="text-sm text-destructive">
                                No se pudieron cargar los productos.
                            </p>
                        )}

                        {fields.map((row, index) => {
                            const itemErrors = errors.items?.[index] ?? {};
                            const item = watchedItems[index];
                            const product = productList.find(
                                (p) => p.id === item?.product_id
                            );
                            const symbol = product
                                ? unitSymbol(product.unit_id)
                                : '';
                            const name = (field) => `items.${index}.${field}`;
                            const id = (field) => `items-${index}-${field}`;

                            return (
                                <div
                                    key={row.id}
                                    className="grid gap-4 rounded-xl border p-4"
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-sm font-medium text-muted-foreground">
                                            Producto {index + 1}
                                        </span>
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon-sm"
                                            onClick={() => remove(index)}
                                            disabled={fields.length === 1}
                                            aria-label={`Quitar producto ${index + 1}`}
                                        >
                                            <Trash2 />
                                        </Button>
                                    </div>

                                    <FieldGroup className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                                        <Field
                                            className="sm:col-span-2 xl:col-span-4"
                                            data-invalid={
                                                !!itemErrors.product_id
                                            }
                                        >
                                            <FieldLabel
                                                htmlFor={id('product_id')}
                                            >
                                                Producto
                                            </FieldLabel>
                                            <Controller
                                                control={control}
                                                name={name('product_id')}
                                                render={({ field }) => (
                                                    <Combobox
                                                        items={productList}
                                                        itemToStringLabel={(
                                                            p
                                                        ) => p.name}
                                                        isItemEqualToValue={(
                                                            a,
                                                            b
                                                        ) => a?.id === b?.id}
                                                        value={product ?? null}
                                                        onValueChange={(p) => {
                                                            field.onChange(
                                                                p?.id ?? null
                                                            );
                                                            // ¿Pide ancho y alto? Si sí y aún no
                                                            // hay medidas, los deja vacíos.
                                                            const byArea =
                                                                !!p?.requires_dimensions;
                                                            setValue(
                                                                name(
                                                                    'requires_dimensions'
                                                                ),
                                                                byArea
                                                            );
                                                            if (
                                                                byArea &&
                                                                !(
                                                                    item?.width >
                                                                        0 &&
                                                                    item?.height >
                                                                        0
                                                                )
                                                            ) {
                                                                setValue(
                                                                    name(
                                                                        'width'
                                                                    ),
                                                                    ''
                                                                );
                                                                setValue(
                                                                    name(
                                                                        'height'
                                                                    ),
                                                                    ''
                                                                );
                                                            }
                                                            // Precio sugerido del catálogo
                                                            setValue(
                                                                name(
                                                                    'unit_price'
                                                                ),
                                                                Number(
                                                                    p?.price ??
                                                                        0
                                                                )
                                                            );
                                                        }}
                                                    >
                                                        <ComboboxInput
                                                            id={id(
                                                                'product_id'
                                                            )}
                                                            className="w-full"
                                                            placeholder={
                                                                products.isLoading
                                                                    ? 'Cargando productos…'
                                                                    : 'Busca por nombre'
                                                            }
                                                            disabled={
                                                                products.isError
                                                            }
                                                            aria-invalid={
                                                                !!itemErrors.product_id
                                                            }
                                                            onBlur={
                                                                field.onBlur
                                                            }
                                                        />
                                                        <ComboboxContent>
                                                            <ComboboxEmpty>
                                                                Sin resultados.
                                                            </ComboboxEmpty>
                                                            <ComboboxList>
                                                                {(p) => (
                                                                    <ComboboxItem
                                                                        key={
                                                                            p.id
                                                                        }
                                                                        value={
                                                                            p
                                                                        }
                                                                    >
                                                                        <span className="flex-1">
                                                                            {
                                                                                p.name
                                                                            }
                                                                        </span>
                                                                        {p.price !=
                                                                            null && (
                                                                            <span className="text-xs text-muted-foreground">
                                                                                {money.format(
                                                                                    p.price
                                                                                )}
                                                                            </span>
                                                                        )}
                                                                    </ComboboxItem>
                                                                )}
                                                            </ComboboxList>
                                                        </ComboboxContent>
                                                    </Combobox>
                                                )}
                                            />
                                            <FieldError
                                                errors={[itemErrors.product_id]}
                                            />
                                        </Field>

                                        {item?.requires_dimensions && (
                                            <>
                                                <NumberField
                                                    id={id('width')}
                                                    label="Ancho"
                                                    suffix="cm"
                                                    error={itemErrors.width}
                                                    {...register(
                                                        name('width'),
                                                        {
                                                            valueAsNumber: true,
                                                        }
                                                    )}
                                                />
                                                <NumberField
                                                    id={id('height')}
                                                    label="Alto"
                                                    suffix="cm"
                                                    error={itemErrors.height}
                                                    {...register(
                                                        name('height'),
                                                        { valueAsNumber: true }
                                                    )}
                                                />
                                            </>
                                        )}
                                        <NumberField
                                            id={id('quantity')}
                                            label="Cantidad"
                                            suffix={symbol}
                                            error={itemErrors.quantity}
                                            {...register(name('quantity'), {
                                                valueAsNumber: true,
                                            })}
                                        />
                                        <NumberField
                                            id={id('unit_price')}
                                            label={
                                                item?.requires_dimensions
                                                    ? 'Precio por m²'
                                                    : 'Precio unitario'
                                            }
                                            prefix="$"
                                            error={itemErrors.unit_price}
                                            {...register(name('unit_price'), {
                                                valueAsNumber: true,
                                            })}
                                        />

                                        {item?.requires_dimensions && (
                                            <p className="-mt-2 text-xs text-muted-foreground sm:col-span-2 xl:col-span-4">
                                                Este producto se cotiza por
                                                medidas: ancho × alto (m²) ×
                                                cantidad × precio.
                                            </p>
                                        )}

                                        <Field
                                            className="sm:col-span-2"
                                            data-invalid={!!itemErrors.notes}
                                        >
                                            <FieldLabel htmlFor={id('notes')}>
                                                Notas
                                            </FieldLabel>
                                            <Textarea
                                                id={id('notes')}
                                                rows={2}
                                                placeholder="Color, tipografía, montaje…"
                                                aria-invalid={
                                                    !!itemErrors.notes
                                                }
                                                {...register(name('notes'))}
                                            />
                                            <FieldError
                                                errors={[itemErrors.notes]}
                                            />
                                        </Field>

                                        <Field className="sm:col-span-2">
                                            <FieldLabel
                                                htmlFor={id('artwork_file')}
                                            >
                                                Archivo de arte
                                            </FieldLabel>
                                            <Input
                                                id={id('artwork_file')}
                                                type="file"
                                                accept="image/*,.pdf,.ai,.svg,.eps,.cdr"
                                                {...register(
                                                    name('artwork_file')
                                                )}
                                            />
                                            <FieldDescription>
                                                Opcional. Imagen, PDF o vector.
                                            </FieldDescription>
                                        </Field>
                                    </FieldGroup>

                                    <div className="flex flex-wrap items-baseline justify-end gap-x-2 text-sm">
                                        <span className="text-muted-foreground tabular-nums">
                                            {subtotalBreakdown(item)}
                                        </span>
                                        <span
                                            className={`font-semibold tabular-nums ${
                                                itemErrors.subtotal
                                                    ? 'text-destructive'
                                                    : ''
                                            }`}
                                        >
                                            {money.format(itemSubtotal(item))}
                                        </span>
                                    </div>
                                    <FieldError
                                        className="text-right"
                                        errors={[itemErrors.subtotal]}
                                    />
                                </div>
                            );
                        })}

                        {errors.items?.root && (
                            <FieldError errors={[errors.items.root]} />
                        )}
                        {errors.items?.message && (
                            <FieldError errors={[errors.items]} />
                        )}

                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => append(emptyItem)}
                            className="justify-self-start"
                        >
                            <Plus />
                            Agregar producto
                        </Button>
                    </CardContent>
                </Card>

                {/* ---------- Entrega (tabla deliveries) ---------- */}
                <Card>
                    <CardHeader>
                        <CardTitle>Entrega</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <DeliveryFields
                            control={control}
                            errors={errors.delivery}
                        />
                    </CardContent>
                </Card>
            </div>

            {/* ---------- Resumen ---------- */}
            <Card className="lg:sticky lg:top-0">
                <CardHeader>
                    <CardTitle>Resumen</CardTitle>
                </CardHeader>
                <CardContent className="grid gap-4">
                    <ul className="grid gap-2 text-sm">
                        {watchedItems.map((item, i) => {
                            const p = productList.find(
                                (x) => x.id === item?.product_id
                            );
                            return (
                                <li
                                    key={fields[i]?.id ?? i}
                                    className="flex min-w-0 items-start justify-between gap-2"
                                >
                                    <span className="min-w-0 flex-1 break-words text-muted-foreground">
                                        {qty.format(
                                            Number(item?.quantity) || 0
                                        )}{' '}
                                        × {p?.name ?? 'Sin producto'}
                                        {chargedByArea(item) &&
                                            ` (${qty.format(item.width)}×${qty.format(item.height)} cm)`}
                                    </span>

                                    <span className="shrink-0 whitespace-nowrap tabular-nums">
                                        {money.format(itemSubtotal(item))}
                                    </span>
                                </li>
                            );
                        })}
                    </ul>

                    <Separator />

                    {hasDelivery && (
                        <dl className="grid gap-1 text-sm">
                            <div className="flex justify-between">
                                <dt className="text-muted-foreground">
                                    Productos
                                </dt>
                                <dd className="tabular-nums">
                                    {money.format(summary.subtotal)}
                                </dd>
                            </div>
                            <div className="flex justify-between">
                                <dt className="text-muted-foreground">
                                    Cuota de entrega
                                </dt>
                                <dd className="tabular-nums">
                                    {summary.deliveryFee
                                        ? money.format(summary.deliveryFee)
                                        : 'Sin costo'}
                                </dd>
                            </div>
                        </dl>
                    )}

                    <div className="flex items-baseline justify-between">
                        <span className="font-medium">Total</span>
                        <span
                            className={`text-2xl font-bold tabular-nums ${
                                errors.total ? 'text-destructive' : 'text-brand'
                            }`}
                        >
                            {money.format(total)}
                        </span>
                    </div>
                    <FieldError errors={[errors.total]} />

                    <Separator />

                    <InitialPaymentFields
                        control={control}
                        register={register}
                        setValue={setValue}
                        errors={errors.payment}
                        total={total}
                    />

                    {serverError && (
                        <p role="alert" className="text-sm text-destructive">
                            {serverError}
                        </p>
                    )}
                    {created && (
                        <p role="status" className="text-sm text-primary">
                            Cotización #{created.id} guardada
                            {Number(created.paid) > 0
                                ? ` con anticipo de ${money.format(Number(created.paid))}`
                                : ''}
                            {created.delivery
                                ? `. Entrega en ${created.delivery.station?.name}.`
                                : '.'}
                        </p>
                    )}

                    <Button
                        type="submit"
                        size="lg"
                        className="w-full"
                        disabled={isSubmitting}
                    >
                        {isSubmitting ? 'Guardando…' : 'Guardar cotización'}
                    </Button>
                </CardContent>
            </Card>
        </form>
    );
}

function NumberField({ id, label, prefix, suffix, error, ...inputProps }) {
    return (
        <Field data-invalid={!!error}>
            <FieldLabel htmlFor={id}>{label}</FieldLabel>
            <InputGroup>
                {prefix && (
                    <InputGroupAddon>
                        <InputGroupText>{prefix}</InputGroupText>
                    </InputGroupAddon>
                )}
                <InputGroupInput
                    id={id}
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0"
                    aria-invalid={!!error}
                    className="tabular-nums"
                    {...inputProps}
                />
                {suffix && (
                    <InputGroupAddon align="inline-end">
                        <InputGroupText>{suffix}</InputGroupText>
                    </InputGroupAddon>
                )}
            </InputGroup>
            <FieldError errors={[error]} />
        </Field>
    );
}
