import { useState } from 'react';
import { Package } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Miniatura de la foto del producto. `photo_url` es una URL firmada que
 * caduca; si ya no sirve (o no hay foto), muestra un ícono.
 */
export default function ProductThumb({ product, className }) {
    const [failed, setFailed] = useState(false);
    const url = product?.photo_url;

    return (
        <div
            className={cn(
                'flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted',
                className
            )}
        >
            {url && !failed ? (
                <img
                    src={url}
                    alt=""
                    loading="lazy"
                    className="size-full object-cover"
                    onError={() => setFailed(true)}
                />
            ) : (
                <Package className="size-4 text-muted-foreground" aria-hidden />
            )}
        </div>
    );
}
