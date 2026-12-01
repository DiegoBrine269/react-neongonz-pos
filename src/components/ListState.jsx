import { AlertTriangle, RotateCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    Empty,
    EmptyContent,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import { errorMessage } from '@/lib/errors';

/**
 * Muestra carga / error / vacío para una lista. Si no aplica ninguno,
 * renderiza `children`.
 */
export default function ListState({
    query,
    isEmpty,
    emptyIcon: EmptyIcon,
    emptyTitle,
    emptyDescription,
    emptyAction,
    notFoundTitle,
    children,
}) {
    const notFound = query.error?.response?.status === 404 && notFoundTitle;
    if (query.isLoading) {
        return (
            <div className="grid gap-2" aria-busy="true" aria-live="polite">
                {Array.from({ length: 5 }, (_, i) => (
                    <Skeleton key={i} className="h-10 w-full" />
                ))}
            </div>
        );
    }

    if (notFound) {
        return (
            <Empty className="border">
                <EmptyHeader>
                    {EmptyIcon && (
                        <EmptyMedia variant="icon">
                            <EmptyIcon />
                        </EmptyMedia>
                    )}
                    <EmptyTitle>{notFoundTitle}</EmptyTitle>
                    <EmptyDescription>
                        Puede que se haya eliminado.
                    </EmptyDescription>
                </EmptyHeader>
                {emptyAction && <EmptyContent>{emptyAction}</EmptyContent>}
            </Empty>
        );
    }

    if (query.isError) {
        return (
            <Empty className="border">
                <EmptyHeader>
                    <EmptyMedia variant="icon">
                        <AlertTriangle />
                    </EmptyMedia>
                    <EmptyTitle>No se pudo cargar la información</EmptyTitle>
                    <EmptyDescription>
                        {errorMessage(query.error, 'Revisa tu conexión.')}
                    </EmptyDescription>
                </EmptyHeader>
                <EmptyContent>
                    <Button variant="outline" onClick={() => query.refetch()}>
                        <RotateCw />
                        Reintentar
                    </Button>
                </EmptyContent>
            </Empty>
        );
    }

    if (isEmpty) {
        return (
            <Empty className="border">
                <EmptyHeader>
                    {EmptyIcon && (
                        <EmptyMedia variant="icon">
                            <EmptyIcon />
                        </EmptyMedia>
                    )}
                    <EmptyTitle>{emptyTitle}</EmptyTitle>
                    {emptyDescription && (
                        <EmptyDescription>{emptyDescription}</EmptyDescription>
                    )}
                </EmptyHeader>
                {emptyAction && <EmptyContent>{emptyAction}</EmptyContent>}
            </Empty>
        );
    }

    return children;
}
