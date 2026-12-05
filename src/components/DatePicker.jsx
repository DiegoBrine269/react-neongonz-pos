import { useState } from 'react';
import { es } from 'date-fns/locale';
import { CalendarIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Input } from '@/components/ui/input';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/ui/popover';
import { formatDate } from '@/lib/format';
import { cn } from '@/lib/utils';

/** "2026-12-01" → Date local (sin desfase de zona horaria). */
function toDate(ymd) {
    if (!ymd) return undefined;
    const [y, m, d] = String(ymd).slice(0, 10).split('-').map(Number);
    return y && m && d ? new Date(y, m - 1, d) : undefined;
}

/** Date → "2026-12-01". */
const toYmd = (date) => (date ? date.toLocaleDateString('en-CA') : '');

/** Días deshabilitados fuera de [min, max] (ambos YYYY-MM-DD). */
function outOfRange(min, max) {
    const matchers = [];
    const from = toDate(min);
    const to = toDate(max);
    if (from) matchers.push({ before: from });
    if (to) matchers.push({ after: to });
    return matchers.length ? matchers : undefined;
}

function CalendarPopover({
    id,
    selected,
    label,
    placeholder,
    invalid,
    disabled,
    className,
    min,
    max,
    onSelect,
    children,
    ...props
}) {
    const [open, setOpen] = useState(false);

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger
                render={
                    <Button
                        id={id}
                        type="button"
                        variant="outline"
                        disabled={disabled}
                        aria-invalid={invalid || undefined}
                        className={cn(
                            'w-full justify-start font-normal',
                            !label && 'text-muted-foreground',
                            className
                        )}
                        {...props}
                    />
                }
            >
                <CalendarIcon />
                <span className="truncate">{label || placeholder}</span>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                    mode="single"
                    locale={es}
                    selected={selected}
                    defaultMonth={selected ?? toDate(min)}
                    disabled={outOfRange(min, max)}
                    onSelect={(date) => onSelect(date, () => setOpen(false))}
                />
                {children}
            </PopoverContent>
        </Popover>
    );
}

/**
 * Selector de fecha. `value` y `onChange` usan YYYY-MM-DD (igual que
 * <input type="date">); `min`/`max` también.
 */
export function DatePicker({
    value,
    onChange,
    placeholder = 'Elige una fecha',
    clearable = false,
    ...props
}) {
    return (
        <CalendarPopover
            selected={toDate(value)}
            label={value ? formatDate(value) : ''}
            placeholder={placeholder}
            onSelect={(date, close) => {
                // Sin `clearable`, volver a pulsar el día no borra la fecha
                if (!date && !clearable) return close();
                onChange(toYmd(date));
                close();
            }}
            {...props}
        />
    );
}

/**
 * Selector de fecha y hora. `value` y `onChange` usan "YYYY-MM-DDTHH:mm"
 * (igual que <input type="datetime-local">); `min` es YYYY-MM-DD.
 */
export function DateTimePicker({
    value,
    onChange,
    placeholder = 'Elige fecha y hora',
    defaultTime = '09:00',
    ...props
}) {
    const ymd = value ? String(value).slice(0, 10) : '';
    const time = value ? String(value).slice(11, 16) : '';

    return (
        <CalendarPopover
            selected={toDate(ymd)}
            label={ymd ? `${formatDate(ymd)}${time ? `, ${time} h` : ''}` : ''}
            placeholder={placeholder}
            onSelect={(date) => {
                if (date) onChange(`${toYmd(date)}T${time || defaultTime}`);
            }}
            {...props}
        >
            <div className="border-t p-3">
                <Input
                    type="time"
                    aria-label="Hora"
                    value={time}
                    disabled={!ymd}
                    onChange={(e) =>
                        ymd && onChange(`${ymd}T${e.target.value || defaultTime}`)
                    }
                    className="appearance-none [&::-webkit-calendar-picker-indicator]:hidden"
                />
            </div>
        </CalendarPopover>
    );
}
