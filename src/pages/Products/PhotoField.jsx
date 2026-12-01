import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ImageOff, ImagePlus, Trash2 } from 'lucide-react';
import { PHOTO_TYPES, photoError } from '@/api/products';
import { Button } from '@/components/ui/button';
import {
    Field,
    FieldDescription,
    FieldError,
    FieldLabel,
} from '@/components/ui/field';

/**
 * Foto del producto con vista previa.
 * - currentUrl: URL firmada de la foto guardada (o null)
 * - file / onFileChange: archivo nuevo elegido
 * - removed / onRemovedChange: quitar la foto guardada
 */
export default function PhotoField({
    currentUrl,
    file,
    onFileChange,
    removed,
    onRemovedChange,
    error,
}) {
    const inputId = useId();
    const inputRef = useRef(null);
    const [localError, setLocalError] = useState(null);
    const [failed, setFailed] = useState(false); // la URL firmada caducó o falló

    // Vista previa del archivo elegido (se libera al cambiar o desmontar)
    const previewUrl = useMemo(
        () => (file ? URL.createObjectURL(file) : null),
        [file]
    );
    useEffect(
        () => () => previewUrl && URL.revokeObjectURL(previewUrl),
        [previewUrl]
    );

    const shownUrl = previewUrl ?? (removed ? null : currentUrl);
    const hasPhoto = !!shownUrl;
    const message = localError ?? error?.message;

    const pick = (e) => {
        const chosen = e.target.files?.[0];
        e.target.value = ''; // permite volver a elegir el mismo archivo
        if (!chosen) return;
        const problem = photoError(chosen);
        setLocalError(problem);
        if (problem) return;
        setFailed(false);
        onFileChange(chosen);
        onRemovedChange(false);
    };

    const remove = () => {
        setLocalError(null);
        onFileChange(null);
        if (currentUrl) onRemovedChange(true);
    };

    return (
        <Field data-invalid={!!message}>
            <FieldLabel htmlFor={inputId}>Foto (opcional)</FieldLabel>
            <div className="flex items-center gap-4">
                <div className="flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border bg-muted">
                    {hasPhoto && !failed ? (
                        <img
                            src={shownUrl}
                            alt="Foto del producto"
                            className="size-full object-cover"
                            onError={() => setFailed(true)}
                        />
                    ) : (
                        <ImageOff
                            className="size-6 text-muted-foreground"
                            aria-hidden
                        />
                    )}
                </div>
                <div className="flex flex-col gap-2">
                    <input
                        ref={inputRef}
                        id={inputId}
                        type="file"
                        accept={PHOTO_TYPES.join(',')}
                        className="sr-only"
                        onChange={pick}
                        aria-invalid={!!message}
                    />
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => inputRef.current?.click()}
                    >
                        <ImagePlus />
                        {hasPhoto ? 'Cambiar foto' : 'Subir foto'}
                    </Button>
                    {hasPhoto && (
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={remove}
                        >
                            <Trash2 />
                            Quitar foto
                        </Button>
                    )}
                </div>
            </div>
            <FieldDescription>
                JPG, PNG o WebP de hasta 5 MB.
                {file && ` Nueva: ${file.name}.`}
                {removed && !file && ' Se quitará al guardar.'}
            </FieldDescription>
            <FieldError>{message}</FieldError>
        </Field>
    );
}
