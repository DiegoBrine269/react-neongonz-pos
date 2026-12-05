import { Controller, useWatch } from 'react-hook-form';
import StationCombobox, { StationMeta } from '@/components/StationCombobox';
import {
    Field,
    FieldContent,
    FieldDescription,
    FieldError,
    FieldGroup,
    FieldLabel,
} from '@/components/ui/field';
import { DateTimePicker } from '@/components/DatePicker';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import { DELIVERY_FEE_NOTE } from './orderSchema';

/**
 * Estación y fecha y hora de entrega. `prefix` es donde viven los campos en
 * el formulario ("delivery" en la cotización nueva, "" en el diálogo).
 * `minDate` (YYYY-MM-DD) es la fecha de la cotización.
 */
export function DeliveryInputs({
    control,
    errors,
    prefix = '',
    minDate,
    className = 'sm:grid-cols-2',
}) {
    const name = (field) => (prefix ? `${prefix}.${field}` : field);
    const id = (field) => (prefix ? `${prefix}-${field}` : field);
    // El servidor marca station_id; el formulario usa station
    const stationError = errors?.station ?? errors?.station_id;

    return (
        <FieldGroup className={cn('grid gap-4', className)}>
            <Controller
                control={control}
                name={name('station')}
                render={({ field }) => (
                    <Field data-invalid={!!stationError}>
                        <FieldLabel htmlFor={id('station')}>
                            Estación
                        </FieldLabel>
                        <StationCombobox
                            id={id('station')}
                            value={field.value}
                            onChange={field.onChange}
                            onBlur={field.onBlur}
                            invalid={!!stationError}
                        />
                        {field.value && (
                            <FieldDescription>
                                <StationMeta station={field.value} />
                            </FieldDescription>
                        )}
                        <FieldError errors={[stationError]} />
                    </Field>
                )}
            />

            <Field data-invalid={!!errors?.delivery_datetime}>
                <FieldLabel htmlFor={id('delivery_datetime')}>
                    Fecha y hora
                </FieldLabel>
                <Controller
                    control={control}
                    name={name('delivery_datetime')}
                    render={({ field }) => (
                        <DateTimePicker
                            id={id('delivery_datetime')}
                            value={field.value}
                            onChange={field.onChange}
                            min={minDate}
                            invalid={!!errors?.delivery_datetime}
                        />
                    )}
                />
                <FieldError errors={[errors?.delivery_datetime]} />
            </Field>
        </FieldGroup>
    );
}

/** Entrega opcional de la cotización nueva (campos `delivery.*`). */
export default function DeliveryFields({ control, errors }) {
    const [enabled, orderDate] = useWatch({
        control,
        name: ['delivery.enabled', 'order_date'],
    });

    return (
        <div className="grid gap-4">
            <Controller
                control={control}
                name="delivery.enabled"
                render={({ field }) => (
                    <Field orientation="horizontal">
                        <FieldContent>
                            <FieldLabel htmlFor="delivery-enabled">
                                Programar entrega
                            </FieldLabel>
                            <FieldDescription>
                                Estación y hora en que se entrega el pedido
                                (opcional). Puedes asignarla después desde el
                                historial. {DELIVERY_FEE_NOTE}
                            </FieldDescription>
                        </FieldContent>
                        <Switch
                            id="delivery-enabled"
                            checked={field.value}
                            onCheckedChange={field.onChange}
                        />
                    </Field>
                )}
            />

            {enabled && (
                <DeliveryInputs
                    control={control}
                    errors={errors}
                    prefix="delivery"
                    minDate={orderDate}
                />
            )}
        </div>
    );
}
