import { Controller, useWatch } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import {
    Field,
    FieldContent,
    FieldDescription,
    FieldError,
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
import { money } from './orderSchema';
import { usePaymentMethods } from './queries';

/**
 * Anticipo opcional de la cotización (campos `payment.*` del formulario).
 * Muestra el saldo pendiente según el total actual.
 */
export default function InitialPaymentFields({
    control,
    register,
    setValue,
    errors,
    total,
}) {
    const methods = usePaymentMethods();
    const [enabled, amount] = useWatch({
        control,
        name: ['payment.enabled', 'payment.amount'],
    });

    const paid = enabled && Number(amount) > 0 ? Number(amount) : 0;
    const balance = Math.round((total - paid) * 100) / 100;

    const fillAmount = (value) =>
        setValue('payment.amount', Math.round(value * 100) / 100, {
            shouldValidate: true,
        });

    return (
        <div className="grid gap-4">
            <Controller
                control={control}
                name="payment.enabled"
                render={({ field }) => (
                    <Field orientation="horizontal">
                        <FieldContent>
                            <FieldLabel htmlFor="payment-enabled">
                                Registrar anticipo
                            </FieldLabel>
                            <FieldDescription>
                                Pago inicial del cliente (opcional).
                            </FieldDescription>
                        </FieldContent>
                        <Switch
                            id="payment-enabled"
                            checked={field.value}
                            onCheckedChange={(checked) => {
                                field.onChange(checked);
                                // Preselecciona el primer método (efectivo)
                                if (checked && methods.data?.length) {
                                    setValue(
                                        'payment.method',
                                        methods.data[0].value
                                    );
                                }
                            }}
                        />
                    </Field>
                )}
            />

            {enabled && (
                <>
                    <Field data-invalid={!!errors?.amount}>
                        <div className="flex items-center justify-between gap-2">
                            <FieldLabel htmlFor="payment-amount">
                                Monto
                            </FieldLabel>
                            <div className="flex gap-1">
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="xs"
                                    disabled={!total}
                                    onClick={() => fillAmount(total / 2)}
                                >
                                    50%
                                </Button>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="xs"
                                    disabled={!total}
                                    onClick={() => fillAmount(total)}
                                >
                                    Total
                                </Button>
                            </div>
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
                                placeholder="0.00"
                                aria-invalid={!!errors?.amount}
                                className="tabular-nums"
                                {...register('payment.amount', {
                                    valueAsNumber: true,
                                })}
                            />
                        </InputGroup>
                        <FieldError errors={[errors?.amount]} />
                    </Field>

                    <Field data-invalid={!!errors?.method}>
                        <FieldLabel htmlFor="payment-method">
                            Método de pago
                        </FieldLabel>
                        <Controller
                            control={control}
                            name="payment.method"
                            render={({ field }) => (
                                <Select
                                    items={methods.data ?? []}
                                    value={field.value}
                                    onValueChange={field.onChange}
                                >
                                    <SelectTrigger
                                        id="payment-method"
                                        className="w-full"
                                        aria-invalid={!!errors?.method}
                                    >
                                        <SelectValue
                                            placeholder={
                                                methods.isLoading
                                                    ? 'Cargando…'
                                                    : 'Elige un método'
                                            }
                                        />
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
                        {methods.isError && (
                            <FieldDescription className="text-destructive">
                                No se pudieron cargar los métodos de pago.
                            </FieldDescription>
                        )}
                        <FieldError errors={[errors?.method]} />
                    </Field>

                    <Field data-invalid={!!errors?.reference}>
                        <FieldLabel htmlFor="payment-reference">
                            Referencia (opcional)
                        </FieldLabel>
                        <Input
                            id="payment-reference"
                            placeholder="Folio, últimos 4 dígitos…"
                            aria-invalid={!!errors?.reference}
                            {...register('payment.reference')}
                        />
                        <FieldError errors={[errors?.reference]} />
                    </Field>

                    <dl className="grid gap-1 text-sm">
                        <div className="flex justify-between">
                            <dt className="text-muted-foreground">Anticipo</dt>
                            <dd className="tabular-nums">
                                −{money.format(paid)}
                            </dd>
                        </div>
                        <div className="flex justify-between font-medium">
                            <dt>Saldo pendiente</dt>
                            <dd
                                className={`tabular-nums ${
                                    balance < 0 ? 'text-destructive' : ''
                                }`}
                            >
                                {money.format(balance)}
                            </dd>
                        </div>
                    </dl>
                </>
            )}
        </div>
    );
}
