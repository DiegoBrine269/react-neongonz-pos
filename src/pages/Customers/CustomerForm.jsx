import { useNavigate, useParams } from 'react-router-dom';
import LinkButton from '@/components/LinkButton';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { UserX } from 'lucide-react';
import { toast } from 'sonner';
import { z } from 'zod';
import { customersApi } from '@/api/resource';
import ListState from '@/components/ListState';
import PageHeader from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
import {
    Field,
    FieldError,
    FieldGroup,
    FieldLabel,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { applyServerErrors, errorMessage } from '@/lib/errors';

// Campos de la tabla customers
const schema = z.object({
    first_name: z.string().trim().min(1, 'Escribe el nombre').max(255),
    last_name: z.string().trim().min(1, 'Escribe el apellido').max(255),
    // Opcional: vacío se manda como null
    email: z
        .string()
        .trim()
        .toLowerCase()
        .max(255)
        .refine((v) => !v || z.email().safeParse(v).success, 'Correo inválido')
        .transform((v) => v || null),
    phone: z
        .string()
        .trim()
        .min(1, 'Escribe el teléfono')
        .max(20, 'Máximo 20 caracteres'),
});

const empty = { first_name: '', last_name: '', email: '', phone: '' };

const toFormValues = (c) => ({
    first_name: c.first_name,
    last_name: c.last_name,
    email: c.email ?? '',
    phone: c.phone ?? '',
});

/** Crea (/customers/new) o edita (/customers/:id/edit) un cliente. */
export default function CustomerForm() {
    const { id } = useParams();
    const isEdit = id != null;
    const navigate = useNavigate();
    const customer = customersApi.useOne(id);
    const save = customersApi.useSave();

    const {
        register,
        handleSubmit,
        setError,
        formState: { errors, isSubmitting },
    } = useForm({
        resolver: zodResolver(schema),
        defaultValues: empty,
        values: customer.data ? toFormValues(customer.data) : undefined,
    });

    const onSubmit = async (values) => {
        try {
            const saved = await save.mutateAsync({ id, ...values });
            toast.success(
                isEdit
                    ? 'Cliente actualizado.'
                    : `${saved.first_name} ${saved.last_name} registrado.`
            );
            navigate('/customers');
        } catch (e) {
            if (!applyServerErrors(e, setError)) {
                toast.error(errorMessage(e, 'No se pudo guardar el cliente.'));
            }
        }
    };

    const form = (
        <Card className="max-w-2xl">
            <form onSubmit={handleSubmit(onSubmit)} noValidate>
                <CardContent>
                    <FieldGroup className="grid gap-4 sm:grid-cols-2">
                        <TextField
                            id="first_name"
                            label="Nombre"
                            autoComplete="given-name"
                            error={errors.first_name}
                            autoFocus={!isEdit}
                            {...register('first_name')}
                        />
                        <TextField
                            id="last_name"
                            label="Apellido"
                            autoComplete="family-name"
                            error={errors.last_name}
                            {...register('last_name')}
                        />
                        <TextField
                            id="email"
                            label="Correo (opcional)"
                            type="email"
                            autoComplete="email"
                            error={errors.email}
                            {...register('email')}
                        />
                        <TextField
                            id="phone"
                            label="Teléfono"
                            type="tel"
                            inputMode="tel"
                            autoComplete="tel"
                            error={errors.phone}
                            {...register('phone')}
                        />
                    </FieldGroup>
                </CardContent>
                <CardFooter className="mt-6 justify-end gap-2">
                    <LinkButton to="/customers" variant="outline">
                        Cancelar
                    </LinkButton>
                    <Button type="submit" disabled={isSubmitting}>
                        {isSubmitting
                            ? 'Guardando…'
                            : isEdit
                              ? 'Guardar cambios'
                              : 'Registrar cliente'}
                    </Button>
                </CardFooter>
            </form>
        </Card>
    );

    return (
        <div className="mx-auto max-w-5xl">
            <PageHeader
                title={isEdit ? 'Editar cliente' : 'Nuevo cliente'}
                description={
                    isEdit && customer.data
                        ? `${customer.data.first_name} ${customer.data.last_name}`
                        : 'Datos de contacto para cotizaciones y entregas.'
                }
                backTo="/customers"
            />

            {isEdit ? (
                <ListState
                    query={customer}
                    isEmpty={false}
                    emptyIcon={UserX}
                    notFoundTitle="Cliente no encontrado"
                    emptyAction={
                        <LinkButton to="/customers" variant="outline">
                            Ver clientes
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

function TextField({ id, label, error, ...inputProps }) {
    return (
        <Field data-invalid={!!error}>
            <FieldLabel htmlFor={id}>{label}</FieldLabel>
            <Input id={id} aria-invalid={!!error} {...inputProps} />
            <FieldError errors={[error]} />
        </Field>
    );
}
