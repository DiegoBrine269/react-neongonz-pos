import LinkButton from '@/components/LinkButton';
import { ArrowLeft } from 'lucide-react';

export default function PageHeader({ title, description, backTo, actions }) {
    return (
        <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
            <div className="flex min-w-0 items-start gap-2">
                {backTo && (
                    <LinkButton
                        to={backTo}
                        variant="ghost"
                        size="icon"
                        aria-label="Regresar"
                        className="mt-0.5"
                    >
                        <ArrowLeft />
                    </LinkButton>
                )}
                <div className="min-w-0">
                    <h1 className="mb-1 text-2xl sm:text-3xl">{title}</h1>
                    {description && (
                        <p className="text-sm text-muted-foreground">
                            {description}
                        </p>
                    )}
                </div>
            </div>
            {actions && (
                <div className="flex flex-wrap items-center gap-2">
                    {actions}
                </div>
            )}
        </div>
    );
}
