import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { money } from '@/lib/format';
import { axisMoney, niceTicks, shortDate } from './dashboardFormat';

/*
 * Gráficas del inicio, hechas con HTML (sin librería). Siguen las reglas de
 * la guía de visualización: una sola serie en color --viz-1 (validado en
 * claro y oscuro), barras de máximo 24 px con 4 px redondeados en la punta y
 * cuadradas en la base, rejilla de 1 px recesiva, textos en colores de texto
 * (nunca en el color de la serie) y tooltip al pasar el mouse o con el teclado.
 */

/**
 * Columnas por día. `days` = [{ date, collected, sold, orders }]; `measure`
 * elige qué columna se grafica. `table` la muestra como tabla.
 */
export function DailyChart({ days, measure, measureLabel, table = false }) {
    const [active, setActive] = useState(null);
    const values = days.map((d) => Number(d[measure]) || 0);
    const max = Math.max(0, ...values);
    const ticks = niceTicks(max);
    const top = ticks.at(-1) || 1;
    const peak = max > 0 ? values.indexOf(max) : -1;
    const n = days.length;

    if (table) {
        return (
            <div className="max-h-72 overflow-y-auto rounded-lg border">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Día</TableHead>
                            <TableHead className="text-right">
                                Cobrado
                            </TableHead>
                            <TableHead className="text-right">
                                Vendido
                            </TableHead>
                            <TableHead className="text-right">
                                Órdenes
                            </TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {[...days].reverse().map((d) => (
                            <TableRow key={d.date}>
                                <TableCell>{shortDate(d.date)}</TableCell>
                                <TableCell className="text-right tabular-nums">
                                    {money.format(Number(d.collected))}
                                </TableCell>
                                <TableCell className="text-right tabular-nums">
                                    {money.format(Number(d.sold))}
                                </TableCell>
                                <TableCell className="text-right tabular-nums">
                                    {d.orders}
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </div>
        );
    }

    const hovered = active != null ? days[active] : null;
    // El tooltip se alinea al borde cuando la columna está en un extremo
    const align =
        active == null
            ? ''
            : active < n * 0.2
              ? 'left'
              : active > n * 0.8
                ? 'right'
                : 'center';

    return (
        <div
            className="grid grid-cols-[3.5rem_1fr] gap-x-2"
            onMouseLeave={() => setActive(null)}
        >
            {/* Eje Y */}
            <div className="relative h-48 text-right text-[11px] text-muted-foreground tabular-nums">
                {ticks.map((t) => (
                    <span
                        key={t}
                        className="absolute right-0 translate-y-1/2"
                        style={{ bottom: `${(t / top) * 100}%` }}
                    >
                        {axisMoney(t)}
                    </span>
                ))}
            </div>

            {/* Área de la gráfica */}
            <div className="relative h-48">
                {ticks.map((t) => (
                    <div
                        key={t}
                        aria-hidden
                        className="absolute inset-x-0 border-t border-border"
                        style={{ bottom: `${(t / top) * 100}%` }}
                    />
                ))}

                <div
                    role="list"
                    aria-label={`${measureLabel} por día`}
                    className="absolute inset-0 flex items-end gap-0.5"
                >
                    {days.map((d, i) => {
                        const value = values[i];
                        return (
                            <div
                                key={d.date}
                                role="listitem"
                                tabIndex={0}
                                aria-label={`${shortDate(d.date)}: ${money.format(value)}`}
                                onMouseEnter={() => setActive(i)}
                                onFocus={() => setActive(i)}
                                onBlur={() => setActive(null)}
                                className={cn(
                                    'relative flex h-full min-w-0 flex-1 items-end justify-center rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring',
                                    active === i && 'bg-muted/60'
                                )}
                            >
                                {/* El máximo lleva su valor encima */}
                                {i === peak && (
                                    <span
                                        className="absolute left-1/2 -translate-x-1/2 text-[11px] font-medium whitespace-nowrap text-foreground tabular-nums"
                                        style={{
                                            bottom: `calc(${(value / top) * 100}% + 4px)`,
                                        }}
                                    >
                                        {axisMoney(value)}
                                    </span>
                                )}
                                {value > 0 && (
                                    <div
                                        data-testid="daily-bar"
                                        className="w-full max-w-6 rounded-t-[4px] bg-viz-1"
                                        style={{
                                            height: `max(2px, ${(value / top) * 100}%)`,
                                        }}
                                    />
                                )}
                            </div>
                        );
                    })}
                </div>

                {hovered && (
                    <div
                        role="tooltip"
                        className={cn(
                            'pointer-events-none absolute -top-2 z-10 w-44 -translate-y-full rounded-lg border bg-popover p-2.5 text-xs text-popover-foreground shadow-md',
                            align === 'center' && '-translate-x-1/2',
                            align === 'right' && '-translate-x-full'
                        )}
                        style={{ left: `${((active + 0.5) / n) * 100}%` }}
                    >
                        <div className="mb-1.5 font-medium">
                            {shortDate(hovered.date)}
                        </div>
                        <TooltipRow
                            label="Cobrado"
                            value={money.format(Number(hovered.collected))}
                            marked={measure === 'collected'}
                        />
                        <TooltipRow
                            label="Vendido"
                            value={money.format(Number(hovered.sold))}
                            marked={measure === 'sold'}
                        />
                        <TooltipRow label="Órdenes" value={hovered.orders} />
                    </div>
                )}
            </div>

            {/* Eje X: una etiqueta por semana, contando desde hoy */}
            <div />
            <div className="mt-1.5 flex gap-0.5 text-[11px] text-muted-foreground">
                {days.map((d, i) => (
                    <div key={d.date} className="relative h-4 min-w-0 flex-1">
                        {(n - 1 - i) % 7 === 0 && (
                            <span className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap">
                                {i === n - 1 ? 'Hoy' : shortDate(d.date)}
                            </span>
                        )}
                    </div>
                ))}
            </div>
        </div>
    );
}

function TooltipRow({ label, value, marked = false }) {
    return (
        <div className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-1.5 text-muted-foreground">
                <span
                    aria-hidden
                    className={cn(
                        'size-2 rounded-full',
                        marked ? 'bg-viz-1' : 'bg-transparent'
                    )}
                />
                {label}
            </span>
            <span className="font-medium tabular-nums">{value}</span>
        </div>
    );
}

/**
 * Barras horizontales con el valor en la punta. `rows` = [{ key, label,
 * value, display, hint?, href? }]; `hint` va en el tooltip del renglón.
 */
export function BarList({ rows, label, emptyText }) {
    if (!rows.length) {
        return (
            <p className="py-6 text-center text-sm text-muted-foreground">
                {emptyText}
            </p>
        );
    }
    const max = Math.max(0, ...rows.map((r) => r.value));

    return (
        <ul aria-label={label} className="grid gap-3">
            {rows.map((row) => {
                const name = row.href ? (
                    <Link to={row.href} className="truncate hover:underline">
                        {row.label}
                    </Link>
                ) : (
                    <span className="truncate">{row.label}</span>
                );
                return (
                    <li
                        key={row.key}
                        title={row.hint}
                        className="grid grid-cols-[minmax(0,8.5rem)_1fr_auto] items-center gap-3 text-sm"
                    >
                        {name}
                        <div className="h-3 min-w-0">
                            {row.value > 0 && (
                                <div
                                    data-testid="bar"
                                    className="h-full rounded-r-[4px] bg-viz-1"
                                    style={{
                                        width: `max(2px, ${(row.value / (max || 1)) * 100}%)`,
                                    }}
                                />
                            )}
                        </div>
                        <span className="text-right font-medium tabular-nums">
                            {row.display}
                        </span>
                    </li>
                );
            })}
        </ul>
    );
}
