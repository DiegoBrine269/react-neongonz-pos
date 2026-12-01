import { Link } from 'react-router-dom';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/**
 * Enlace con apariencia de botón. Es un <a> real (rol "link"), así que los
 * lectores de pantalla lo anuncian como enlace y se puede abrir en otra pestaña.
 * Úsalo en lugar de <Button render={<Link />}> para navegar.
 */
export default function LinkButton({ variant, size, className, ...props }) {
    return (
        <Link
            className={cn(buttonVariants({ variant, size }), className)}
            {...props}
        />
    );
}
