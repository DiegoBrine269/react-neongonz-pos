import { Link, useNavigate, useParams } from 'react-router-dom';
import LinkButton from '@/components/LinkButton';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { PackageX } from 'lucide-react';
import { toast } from 'sonner';
import { z } from 'zod';
import { useState } from 'react';
import { useSaveProduct } from '@/api/products';
import { categoriesApi, productsApi, unitsApi } from '@/api/resource';
import PhotoField from './PhotoField';
import ListState from '@/components/ListState';
import PageHeader from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
import {
    Field,
    FieldContent,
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
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { applyServerErrors, errorMessage } from '@/lib/errors';
import { margin, money, percent } from '@/lib/format';

const MAX_MONEY = 99999999.99;

// Campo de dinero opcional: vacío → null
const optionalMoney = z.preprocess(
    (v) => (v === '' || Number.isNaN(v) ? null : v),
    z
        .number({ error: 'Escribe un número' })
        .nonnegative('No puede ser negativo')
        .max(MAX_MONEY, 'Cantidad demasiado grande')
        .nullable()
);

const emptyToNull = (v) => v || null;

// Campos de la tabla products
const schema = z.object({
    name: z.string().trim().min(1, 'Escribe el nombre').max(255),
    sku: z.string().trim().max(255).transform(emptyToNull),
    product_category_id: z.number({ error: 'Elige una categoría' }),
    unit_id: z.number({ error: 'Elige una unidad' }),
    description: z.string().trim().transform(emptyToNull),
    price: optionalMoney,
    cost: optionalMoney,
    is_active: z.boolean(),
    requires_dimensions: z.boolean(),
});

const empty = {
    name: '',
    sku: '',
    product_category_id: null,
    unit_id: null,
    description: '',
    price: '',
    cost: '',
    is_active: true,
    requires_dimensions: false,
};

const toFormValues = (p) => ({
    name: p.name,
    sku: p.sku ?? '',
    product_category_id: p.product_category_id,
    unit_id: p.unit_id,
    description: p.description ?? '',
    price: p.price == null ? '' : Number(p.price),
    cost: p.cost == null ? '' : Number(p.cost),
    is_active: p.is_active,
    requires_dimensions: !!p.requires_dimensions,
});

/** Crea (/products/new) o edita (/products/:id/edit) un producto. */
export default function ProductForm() {
    const { id } = useParams();
    const isEdit = id != null;
    const navigate = useNavigate();
    const product = productsApi.useOne(id);
    const categories = categoriesApi.useList({ all: 1 });
    const units = unitsApi.useList();
    const save = useSaveProduct();
    // La foto va fuera de react-hook-form: es un File, no un valor del esquema
    const [photo, setPhoto] = useState(null);
    const [removePhoto, setRemovePhoto] = useState(false);

    const {
        control,
        register,
        handleSubmit,
        setError,
        formState: { errors, isSubmitting },
    } = useForm({
        resolver: zodResolver(schema),
        defaultValues: empty,
        values: product.data ? toFormValues(product.data) : undefined,
    });

    const [price, cost, categoryId] = useWatch({
        control,
        name: ['price', 'cost', 'product_category_id'],
    });
    const m = margin(price === '' ? null : price, cost === '' ? null : cost);

    // Solo categorías activas, más la actual aunque esté desactivada.
    const categoryItems = (categories.data ?? [])
        .filter((c) => c.is_active || c.id === categoryId)
        .map((c) => ({
            value: c.id,
            label: c.is_active ? c.name : `${c.name} (inactiva)`,
        }));
    const unitItems = (units.data ?? []).map((u) => ({
        value: u.id,
        label: `${u.name} (${u.symbol})`,
    }));

    const onSubmit = async (values) => {
        try {
            const saved = await save.mutateAsync({
                id,
                values,
                photo,
                removePhoto,
            });
            toast.success(
                isEdit ? 'Producto actualizado.' : `${saved.name} agregado.`
            );
            navigate('/products');
        } catch (e) {
            if (!applyServerErrors(e, setError)) {
                toast.error(errorMessage(e, 'No se pudo guardar el producto.'));
            }
        }
    };

    const form = (
        <Card className="max-w-3xl">
            <form onSubmit={handleSubmit(onSubmit)} noValidate>
                <CardContent>
                    <FieldGroup className="grid gap-4 sm:grid-cols-2">
                        <Field
                            className="sm:col-span-2"
                            data-invalid={!!errors.name}
                        >
                            <FieldLabel htmlFor="name">Nombre</FieldLabel>
                            <Input
                                id="name"
                                autoFocus={!isEdit}
                                aria-invalid={!!errors.name}
                                {...register('name')}
                            />
                            <FieldError errors={[errors.name]} />
                        </Field>

                        <SelectField
                            control={control}
                            name="product_category_id"
                            label="Categoría"
                            items={categoryItems}
                            loading={categories.isLoading}
                            error={errors.product_category_id}
                            hint={
                                <Link
                                    to="/products/categories"
                                    className="text-primary hover:underline"
                                >
                                    Administrar categorías
                                </Link>
                            }
                        />
                        <SelectField
                            control={control}
                            name="unit_id"
                            label="Unidad de medida"
                            items={unitItems}
                            loading={units.isLoading}
                            error={errors.unit_id}
                            hint={
                                <Link
                                    to="/products/units"
                                    className="text-primary hover:underline"
                                >
                                    Administrar unidades
                                </Link>
                            }
                        />

                        <MoneyField
                            id="price"
                            label="Precio de venta"
                            error={errors.price}
                            {...register('price', { valueAsNumber: true })}
                        />
                        <MoneyField
                            id="cost"
                            label="Costo"
                            error={errors.cost}
                            {...register('cost', { valueAsNumber: true })}
                        />
                        <p className="-mt-2 text-sm text-muted-foreground sm:col-span-2">
                            Margen:{' '}
                            <span
                                className={
                                    m != null && m < 0
                                        ? 'font-medium text-destructive'
                                        : 'font-medium text-foreground'
                                }
                            >
                                {m == null
                                    ? '—'
                                    : `${percent.format(m)} (${money.format(
                                          Number(price) - Number(cost)
                                      )} por unidad)`}
                            </span>
                        </p>

                        <Field data-invalid={!!errors.sku}>
                            <FieldLabel htmlFor="sku">
                                SKU (opcional)
                            </FieldLabel>
                            <Input
                                id="sku"
                                aria-invalid={!!errors.sku}
                                {...register('sku')}
                            />
                            <FieldError errors={[errors.sku]} />
                        </Field>

                        <Controller
                            control={control}
                            name="is_active"
                            render={({ field }) => (
                                <Field
                                    orientation="horizontal"
                                    className="self-end rounded-xl border p-3"
                                >
                                    <FieldContent>
                                        <FieldLabel htmlFor="is_active">
                                            Activo
                                        </FieldLabel>
                                        <FieldDescription>
                                            Los inactivos no se pueden cotizar.
                                        </FieldDescription>
                                    </FieldContent>
                                    <Switch
                                        id="is_active"
                                        checked={field.value}
                                        onCheckedChange={field.onChange}
                                    />
                                </Field>
                            )}
                        />

                        <Controller
                            control={control}
                            name="requires_dimensions"
                            render={({ field }) => (
                                <Field
                                    orientation="horizontal"
                                    className="rounded-xl border p-3 sm:col-span-2"
                                >
                                    <FieldContent>
                                        <FieldLabel htmlFor="requires_dimensions">
                                            Se cotiza por medidas
                                        </FieldLabel>
                                        <FieldDescription>
                                            En las órdenes pide ancho y alto
                                            (cm) y cobra por m². Si no, se cobra
                                            cantidad × precio.
                                        </FieldDescription>
                                    </FieldContent>
                                    <Switch
                                        id="requires_dimensions"
                                        checked={field.value}
                                        onCheckedChange={field.onChange}
                                    />
                                </Field>
                            )}
                        />

                        <Field
                            className="sm:col-span-2"
                            data-invalid={!!errors.description}
                        >
                            <FieldLabel htmlFor="description">
                                Descripción (opcional)
                            </FieldLabel>
                            <Textarea
                                id="description"
                                rows={3}
                                aria-invalid={!!errors.description}
                                {...register('description')}
                            />
                            <FieldError errors={[errors.description]} />
                        </Field>

                        <div className="sm:col-span-2">
                            <PhotoField
                                currentUrl={product.data?.photo_url}
                                file={photo}
                                onFileChange={setPhoto}
                                removed={removePhoto}
                                onRemovedChange={setRemovePhoto}
                                error={errors.photo}
                            />
                        </div>
                    </FieldGroup>
                </CardContent>
                <CardFooter className="mt-6 justify-end gap-2">
                    <LinkButton to="/products" variant="outline">
                        Cancelar
                    </LinkButton>
                    <Button type="submit" disabled={isSubmitting}>
                        {isSubmitting
                            ? 'Guardando…'
                            : isEdit
                              ? 'Guardar cambios'
                              : 'Agregar producto'}
                    </Button>
                </CardFooter>
            </form>
        </Card>
    );

    return (
        <div className="mx-auto max-w-6xl">
            <PageHeader
                title={isEdit ? 'Editar producto' : 'Nuevo producto'}
                description={isEdit ? product.data?.name : undefined}
                backTo="/products"
            />
            {isEdit ? (
                <ListState
                    query={product}
                    isEmpty={false}
                    emptyIcon={PackageX}
                    notFoundTitle="Producto no encontrado"
                    emptyAction={
                        <LinkButton to="/products" variant="outline">
                            Ver catálogo
                        </LinkButton>
                    }
                >
                    {form}
                </ListState>
            ) : (
                form
            )}
        </div>
    );
}

function SelectField({ control, name, label, items, loading, error, hint }) {
    return (
        <Field data-invalid={!!error}>
            <FieldLabel htmlFor={name}>{label}</FieldLabel>
            <Controller
                control={control}
                name={name}
                render={({ field }) => (
                    <Select
                        items={items}
                        value={field.value}
                        onValueChange={field.onChange}
                    >
                        <SelectTrigger
                            id={name}
                            className="w-full"
                            aria-invalid={!!error}
                            onBlur={field.onBlur}
                        >
                            <SelectValue
                                placeholder={
                                    loading ? 'Cargando…' : 'Elige una opción'
                                }
                            />
                        </SelectTrigger>
                        <SelectContent>
                            {items.map((item) => (
                                <SelectItem key={item.value} value={item.value}>
                                    {item.label}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                )}
            />
            {hint && <FieldDescription>{hint}</FieldDescription>}
            <FieldError errors={[error]} />
        </Field>
    );
}

function MoneyField({ id, label, error, ...inputProps }) {
    return (
        <Field data-invalid={!!error}>
            <FieldLabel htmlFor={id}>{label}</FieldLabel>
            <InputGroup>
                <InputGroupAddon>
                    <InputGroupText>$</InputGroupText>
                </InputGroupAddon>
                <InputGroupInput
                    id={id}
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0"
                    placeholder="0.00"
                    aria-invalid={!!error}
                    className="tabular-nums"
                    {...inputProps}
                />
            </InputGroup>
            <FieldError errors={[error]} />
        </Field>
    );
}
