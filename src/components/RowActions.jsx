import { MoreHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

/**
 * Menú "⋯" de cada fila.
 * actions: [{ label, icon, onClick, destructive?, separatorBefore? }]
 */
export default function RowActions({ label, actions }) {
    return (
        <DropdownMenu>
            <DropdownMenuTrigger
                render={
                    <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Acciones de ${label}`}
                    />
                }
            >
                <MoreHorizontal />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
                {actions.map(
                    ({
                        label,
                        icon: Icon,
                        onClick,
                        destructive,
                        separatorBefore,
                    }) => [
                        separatorBefore && (
                            <DropdownMenuSeparator key={`${label}-sep`} />
                        ),
                        <DropdownMenuItem
                            key={label}
                            onClick={onClick}
                            variant={destructive ? 'destructive' : 'default'}
                        >
                            {Icon && <Icon />}
                            {label}
                        </DropdownMenuItem>,
                    ]
                )}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
