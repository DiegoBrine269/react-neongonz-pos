import { Moon, Sun } from 'lucide-react';
import { useTheme } from 'next-themes';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { SidebarTrigger } from '@/components/ui/sidebar';

export default function AppHeader() {
    const { resolvedTheme, setTheme } = useTheme();

    return (
        <header className="flex h-14 shrink-0 items-center gap-2 border-b bg-card px-4">
            <SidebarTrigger aria-label="Mostrar u ocultar menú" />
            <Separator orientation="vertical" className="mx-1 h-5" />

            <div className="flex-1" />

            <Button
                variant="ghost"
                size="icon"
                onClick={() =>
                    setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')
                }
                aria-label="Cambiar tema"
            >
                {resolvedTheme === 'dark' ? (
                    <Sun className="size-5" />
                ) : (
                    <Moon className="size-5" />
                )}
            </Button>
        </header>
    );
}
