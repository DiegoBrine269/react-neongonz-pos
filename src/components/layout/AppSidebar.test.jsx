import { describe, expect, it } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SidebarProvider } from '@/components/ui/sidebar';
import { renderRoute } from '@/test/utils';
import AppSidebar from './AppSidebar';

function setup(url = '/', { open = true } = {}) {
    const user = userEvent.setup();
    const view = renderRoute(
        <SidebarProvider defaultOpen={open}>
            <AppSidebar />
        </SidebarProvider>,
        { path: '/*', url }
    );
    return { user, ...view };
}

const link = (name) => screen.queryByRole('link', { name });
const location = () => screen.getByTestId('location');

describe('AppSidebar', () => {
    it('las secciones que no son la actual empiezan plegadas', () => {
        setup('/');

        expect(link('Productos')).toBeInTheDocument();
        expect(link('Categorías')).not.toBeInTheDocument();
        expect(link('Historial')).not.toBeInTheDocument();
    });

    it('la sección de la ruta actual empieza desplegada', () => {
        setup('/customers/new');

        expect(link('Nuevo cliente')).toBeInTheDocument();
        expect(link('Lista')).toBeInTheDocument();
        expect(link('Categorías')).not.toBeInTheDocument();
    });

    it.each([
        [
            'Productos',
            '/products',
            ['Catálogo', 'Categorías', 'Unidades de medida'],
        ],
        ['Punto de venta', '/orders', ['Historial', 'Nueva orden']],
        ['Clientes', '/customers', ['Nuevo cliente', 'Lista']],
    ])(
        'clic en "%s" abre su índice (%s) y despliega sus subdivisiones',
        async (section, index, subLinks) => {
            const { user } = setup('/');

            await user.click(link(section));

            expect(location()).toHaveTextContent(new RegExp(`^${index}$`));
            for (const name of subLinks) {
                expect(
                    await screen.findByRole('link', { name })
                ).toBeInTheDocument();
            }
        }
    );

    it('desde una subdivisión, clic en la sección regresa a su índice y sigue desplegada', async () => {
        const { user } = setup('/products/units');

        await user.click(link('Productos'));

        expect(location()).toHaveTextContent(/^\/products$/);
        expect(link('Unidades de medida')).toBeInTheDocument();
    });

    it('la flecha pliega y despliega sin cambiar de página', async () => {
        const { user } = setup('/products');

        await user.click(
            screen.getByRole('button', { name: 'Ocultar Productos' })
        );
        await waitFor(() => expect(link('Categorías')).not.toBeInTheDocument());
        expect(location()).toHaveTextContent(/^\/products$/);

        await user.click(
            screen.getByRole('button', { name: 'Mostrar Productos' })
        );
        expect(
            await screen.findByRole('link', { name: 'Categorías' })
        ).toBeInTheDocument();
        expect(location()).toHaveTextContent(/^\/products$/);
    });

    it('al entrar a otra sección por una subdivisión, la despliega', async () => {
        const { user } = setup('/');

        await user.click(link('Clientes'));
        await user.click(
            await screen.findByRole('link', { name: 'Nuevo cliente' })
        );

        expect(location()).toHaveTextContent(/^\/customers\/new$/);
        expect(link('Lista')).toBeInTheDocument();
    });

    it('en modo íconos, clic en una sección expande el sidebar y abre su índice', async () => {
        const { user, container } = setup('/', { open: false });
        const sidebar = () =>
            container.querySelector('[data-slot="sidebar"][data-state]');
        expect(sidebar()).toHaveAttribute('data-state', 'collapsed');

        await user.click(link('Productos'));

        expect(sidebar()).toHaveAttribute('data-state', 'expanded');
        expect(location()).toHaveTextContent(/^\/products$/);
        expect(
            await screen.findByRole('link', { name: 'Categorías' })
        ).toBeInTheDocument();
    });

    it('los enlaces directos siguen funcionando', async () => {
        const { user } = setup('/products');

        await user.click(link('Inicio'));

        expect(location()).toHaveTextContent(/^\/$/);
    });
});
