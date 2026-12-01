import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';

/**
 * Diálogo con un formulario adentro. `children` son los campos; el botón
 * de guardar hace submit del <form>.
 */
export default function FormDialog({
    open,
    onOpenChange,
    title,
    description,
    onSubmit,
    submitting,
    submitLabel = 'Guardar',
    children,
}) {
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <form onSubmit={onSubmit} noValidate className="grid gap-6">
                    <DialogHeader>
                        <DialogTitle>{title}</DialogTitle>
                        {description && (
                            <DialogDescription>{description}</DialogDescription>
                        )}
                    </DialogHeader>
                    {children}
                    <DialogFooter>
                        <DialogClose
                            render={<Button variant="outline" type="button" />}
                        >
                            Cancelar
                        </DialogClose>
                        <Button type="submit" disabled={submitting}>
                            {submitting ? 'Guardando…' : submitLabel}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
