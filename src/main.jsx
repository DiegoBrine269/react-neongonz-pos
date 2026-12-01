import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { QueryProvider } from '@/providers/QueryProvider';
import { ThemeProvider } from '@/providers/ThemeProvider';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Toaster } from '@/components/ui/sonner';

import './index.css';
import App from './App.jsx';

const updateSW = registerSW({
    onNeedRefresh() {
        console.log('Hay una nueva versión disponible.');
    },
    onOfflineReady() {
        console.log('La aplicación está lista para funcionar sin conexión.');
    },
});

updateSW();

createRoot(document.getElementById('root')).render(
    <StrictMode>
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
            <QueryProvider>
                <TooltipProvider>
                    <App />
                    <Toaster richColors closeButton />
                </TooltipProvider>
            </QueryProvider>
        </ThemeProvider>
    </StrictMode>
);
