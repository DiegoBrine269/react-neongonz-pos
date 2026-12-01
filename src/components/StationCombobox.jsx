import { useState } from 'react';
import { useStations } from '@/api/stations';
import {
    Combobox,
    ComboboxContent,
    ComboboxEmpty,
    ComboboxInput,
    ComboboxItem,
    ComboboxList,
} from '@/components/ui/combobox';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { cn } from '@/lib/utils';

/**
 * Buscador de estaciones. `value` es el objeto de la estación (o null), para
 * poder mostrarla aunque no esté en los resultados de la búsqueda actual.
 */
export default function StationCombobox({
    id,
    value,
    onChange,
    onBlur,
    invalid,
}) {
    const [open, setOpen] = useState(false);
    const [input, setInput] = useState('');
    // Con una estación elegida, el input muestra su nombre: al abrir se
    // listan todas en vez de buscar ese nombre.
    const query = input.trim() === value?.name ? '' : input.trim();
    const search = useDebouncedValue(query);
    const stations = useStations(search, { enabled: open });

    let emptyMessage = 'Sin resultados.';
    if (stations.isError)
        emptyMessage = 'No se pudieron cargar las estaciones.';
    else if (stations.isFetching && !stations.data) emptyMessage = 'Buscando…';

    return (
        <Combobox
            items={stations.data ?? []}
            filter={null} // filtra el servidor
            itemToStringLabel={(s) => s.name}
            isItemEqualToValue={(a, b) => a?.id === b?.id}
            value={value ?? null}
            onValueChange={(s) => onChange(s ?? null)}
            onInputValueChange={setInput}
            onOpenChange={setOpen}
        >
            <ComboboxInput
                id={id}
                className="w-full"
                placeholder="Busca la estación"
                aria-invalid={invalid}
                onBlur={onBlur}
            />
            <ComboboxContent>
                <ComboboxEmpty>{emptyMessage}</ComboboxEmpty>
                <ComboboxList>
                    {(s) => (
                        <ComboboxItem key={s.id} value={s}>
                            <div className="flex flex-col">
                                <span>{s.name}</span>
                                <StationMeta
                                    station={s}
                                    className="text-xs text-muted-foreground"
                                />
                            </div>
                        </ComboboxItem>
                    )}
                </ComboboxList>
            </ComboboxContent>
        </Combobox>
    );
}

/** "01" → "1" (el Metro numera sus líneas con cero a la izquierda). */
const lineLabel = (number) => String(number).replace(/^0+(?=.)/, '');

/** "Metro · ● Línea 2". La estación trae transport_line.transport_system. */
export function StationMeta({ station, className }) {
    const line = station?.transport_line;
    const system = line?.transport_system?.name;
    if (!system && !line) return null;

    return (
        <span className={cn('inline-flex items-center gap-1.5', className)}>
            {system}
            {system && line && <span aria-hidden>·</span>}
            {line && (
                <span className="inline-flex items-center gap-1">
                    {line.color && (
                        <span
                            aria-hidden
                            className="size-2 rounded-full"
                            style={{ backgroundColor: line.color }}
                        />
                    )}
                    Línea {lineLabel(line.line_number)}
                </span>
            )}
        </span>
    );
}
