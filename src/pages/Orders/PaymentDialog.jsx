import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { usePaymentMethods, useSavePayment } from '@/api/orders';
import { DatePicker } from '@/components/DatePicker';
import FormDialog from '@/components/FormDialog';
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
import { applyServerErrors, errorMessage } from '@/lib/errors';
import { money, todayYmd } from '@/lib/format';
import { toCents } from './balance';
import { paymentSchema } from './paymentSchema';

/**
 * Registra un pago nuevo (payment = null) o edita uno existente.
 * `balance` es el saldo pendiente actual de la cotización. Si el pago deja el
 * saldo en 0 (y había saldo), llama a `onSettled` para preguntar el estado.
 */
export default function PaymentDialog({
    orderId,
    balance,
    payment,
    onClose,
    onSettled,
}) {
    const methods = usePaymentMethods();
    const save = useSavePayment();
    // Al editar, el propio pago no cuenta contra el saldo
    const maxAmount = (toCents(balance) + toCents(payment?.amount)) / 100;

    const {
        control,
        register,
        handleSubmit,
        setValue,
        setError,
        formState: { errors, isSubmitting },
    } = useForm({
        resolver: zodResolver(paymentSchema(maxAmount)),
        defaultValues: {
            amount: payment ? Number(payment.amount) : maxAmount || '',
            payment_date: payment?.payment_date ?? todayYmd(),
            method: payment?.method ?? 'efectivo',
            reference: payment?.reference ?? '',
            notes: payment?.notes ?? '',
        },
    });

    const onSubmit = async (values) => {
        try {
            await save.mutateAsync({ id: payment?.id, orderId, ...values });
            toast.success(payment ? 'Pago actualizado.' : 'Pago registrado.');
            const settles =
                toCents(balance) > 0 &&
                toCents(values.amount) === toCents(maxAmount);
            onClose();
            if (settles) onSettled?.();
        } catch (e) {
            if (!applyServerErrors(e, setError)) {
                toast.error(errorMessage(e, 'No se pudo guardar el pago.'));
            }
        }
    };

    return (
        <FormDialog
            open
            onOpenChange={(open) => !open && onClose()}
            title={payment ? 'Editar pago' : 'Registrar pago'}
            description={`Saldo disponible: ${money.format(maxAmount)}`}
            onSubmit={handleSubmit(onSubmit)}
            submitting={isSubmitting}
            submitLabel={payment ? 'Guardar cambios' : 'Registrar pago'}
        >
            <FieldGroup className="grid gap-4 sm:grid-cols-2">
                <Field data-invalid={!!errors.amount}>
                    <div className="flex items-center justify-between gap-2">
                        <FieldLabel htmlFor="payment-amount">Monto</FieldLabel>
                        <Button
                            type="button"
                            variant="outline"
                            size="xs"
                            onClick={() =>
                                setValue('amount', maxAmount, {
                                    shouldValidate: true,
                                })
                            }
                        >
                            Liquidar
                        </Button>
                    </div>
                    <InputGroup>
                        <InputGroupAddon>
                            <InputGroupText>$</InputGroupText>
                        </InputGroupAddon>
                        <InputGroupInput
                            id="payment-amount"
                            type="number"
                            inputMode="decimal"
                            step="0.01"
                            min="0"
                            autoFocus
                            aria-invalid={!!errors.amount}
                            className="tabular-nums"
                            {...register('amount', { valueAsNumber: true })}
                        />
                    </InputGroup>
                    <FieldError errors={[errors.amount]} />
                </Field>

                <Field data-invalid={!!errors.payment_date}>
                    <FieldLabel htmlFor="payment-date">Fecha</FieldLabel>
                    <Controller
                        control={control}
                        name="payment_date"
                        render={({ field }) => (
                            <DatePicker
                                id="payment-date"
                                value={field.value}
                                onChange={field.onChange}
                                invalid={!!errors.payment_date}
                            />
                        )}
                    />
                    <FieldError errors={[errors.payment_date]} />
                </Field>

                <Field data-invalid={!!errors.method}>
                    <FieldLabel htmlFor="payment-method">
                        Método de pago
                    </FieldLabel>
                    <Controller
                        control={control}
                        name="method"
                        render={({ field }) => (
                            <Select
                                items={methods.data ?? []}
                                value={field.value}
                                onValueChange={field.onChange}
                            >
                                <SelectTrigger
                                    id="payment-method"
                                    className="w-full"
                                    aria-invalid={!!errors.method}
                                >
                                    <SelectValue placeholder="Elige un método" />
                                </SelectTrigger>
                                <SelectContent>
                                    {(methods.data ?? []).map((m) => (
                                        <SelectItem
                                            key={m.value}
                                            value={m.value}
                                        >
                                            {m.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        )}
                    />
                    <FieldError errors={[errors.method]} />
                </Field>

                <Field data-invalid={!!errors.reference}>
                    <FieldLabel htmlFor="payment-reference">
                        Referencia
                    </FieldLabel>
                    <Input
                        id="payment-reference"
                        placeholder="Folio, últimos 4 dígitos…"
                        aria-invalid={!!errors.reference}
                        {...register('reference')}
                    />
                    <FieldError errors={[errors.reference]} />
                </Field>

                <Field className="sm:col-span-2" data-invalid={!!errors.notes}>
                    <FieldLabel htmlFor="payment-notes">Notas</FieldLabel>
                    <Input
                        id="payment-notes"
                        aria-invalid={!!errors.notes}
                        {...register('notes')}
                    />
                    <FieldDescription>Opcional.</FieldDescription>
                    <FieldError errors={[errors.notes]} />
                </Field>
            </FieldGroup>
        </FormDialog>
    );
}
