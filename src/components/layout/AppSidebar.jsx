import { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
    ChevronRight,
    LayoutDashboard,
    ShoppingCart,
    Package,
    Users,
    Settings,
} from 'lucide-react';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '@/components/ui/collapsible';
import {
    Sidebar,
    SidebarContent,
    SidebarGroup,
    SidebarGroupContent,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    SidebarMenuSub,
    SidebarMenuSubButton,
    SidebarMenuSubItem,
    SidebarRail,
    useSidebar,
} from '@/components/ui/sidebar';

// Edita aquí las secciones del menú.
// - Con subdivisiones: usa `base` + `items`.
// - Sin subdivisiones (enlace directo): usa solo `to`.
const sections = [
    {
        label: 'Inicio',
        icon: LayoutDashboard,
        base: '/',
        items: [],
    },
    {
        label: 'Punto de venta',
        icon: ShoppingCart,
        base: '/sales',
        items: [
            { to: '/sales', label: 'Nueva cotización' },
            { to: '/sales/history', label: 'Historial' },
            // { to: '/sales/corte', label: 'Corte de caja' },
        ],
    },
    {
        label: 'Productos',
        icon: Package,
        base: '/products',
        items: [
            { to: '/products', label: 'Catálogo' },
            { to: '/products/categories', label: 'Categorías' },
            { to: '/products/units', label: 'Unidades de medida' },
            // { to: '/products/inventario', label: 'Inventario' },
        ],
    },
    {
        label: 'Clientes',
        icon: Users,
        base: '/customers',
        items: [
            { to: '/customers/new', label: 'Nuevo cliente' },
            { to: '/customers', label: 'Lista' },
        ],
    },
    {
        label: 'Configuración',
        icon: Settings,
        to: '/configuracion',
    },
];

function isSectionActive(pathname, section) {
    const base = section.base ?? section.to;
    if (pathname === base) return true;
    if (section.items?.some((item) => item.to === pathname)) return true;
    if (base === '/') return false;
    return pathname.startsWith(`${base}/`);
}

function NavLinkItem({ section, pathname }) {
    const { label, icon: Icon, to } = section;
    const { setOpenMobile } = useSidebar();

    return (
        <SidebarMenuItem>
            <SidebarMenuButton
                render={
                    <NavLink
                        to={to}
                        end={to === '/'}
                        onClick={() => setOpenMobile(false)}
                    />
                }
                isActive={isSectionActive(pathname, section)}
                tooltip={label}
                className="data-active:bg-sidebar-primary data-active:text-sidebar-primary-foreground"
            >
                <Icon />
                <span>{label}</span>
            </SidebarMenuButton>
        </SidebarMenuItem>
    );
}

function NavSection({ section, pathname }) {
    const { label, icon: Icon, items } = section;
    const { state, setOpen: setSidebarOpen, setOpenMobile } = useSidebar();
    const active = isSectionActive(pathname, section);
    const [open, setOpen] = useState(active);

    return (
        <Collapsible
            open={open}
            onOpenChange={setOpen}
            render={<SidebarMenuItem />}
        >
            <CollapsibleTrigger
                render={<SidebarMenuButton tooltip={label} isActive={active} />}
                onClick={() => {
                    // Con el sidebar en modo íconos, al hacer clic lo expandimos
                    // para que se vean las subdivisiones.
                    if (state === 'collapsed') {
                        setSidebarOpen(true);
                        setOpen(true);
                    }
                }}
                className="group-data-[collapsible=icon]:data-active:bg-sidebar-primary group-data-[collapsible=icon]:data-active:text-sidebar-primary-foreground [&[data-panel-open]>svg:last-child]:rotate-90"
            >
                <Icon />
                <span>{label}</span>
                <ChevronRight className="ml-auto transition-transform duration-200" />
            </CollapsibleTrigger>

            <CollapsibleContent>
                <SidebarMenuSub>
                    {items.map((item) => (
                        <SidebarMenuSubItem key={item.to}>
                            <SidebarMenuSubButton
                                render={
                                    <NavLink
                                        to={item.to}
                                        end
                                        onClick={() => setOpenMobile(false)}
                                    />
                                }
                                isActive={pathname === item.to}
                                className="data-active:bg-sidebar-primary data-active:text-sidebar-primary-foreground"
                            >
                                <span>{item.label}</span>
                            </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                    ))}
                </SidebarMenuSub>
            </CollapsibleContent>
        </Collapsible>
    );
}

export default function AppSidebar() {
    const { pathname } = useLocation();

    return (
        <Sidebar collapsible="icon">
            <SidebarHeader className="h-14 justify-center border-b">
                <span className="truncate px-2 text-lg font-bold tracking-wide text-brand group-data-[collapsible=icon]:hidden">
                    NEÓN GONZ
                </span>
                <span className="hidden text-center text-lg font-bold text-brand group-data-[collapsible=icon]:block">
                    N
                </span>
            </SidebarHeader>

            <SidebarContent>
                <SidebarGroup>
                    <SidebarGroupContent>
                        <SidebarMenu>
                            {sections.map((section) =>
                                section.items?.length ? (
                                    <NavSection
                                        key={section.label}
                                        section={section}
                                        pathname={pathname}
                                    />
                                ) : (
                                    <NavLinkItem
                                        key={section.label}
                                        section={section}
                                        pathname={pathname}
                                    />
                                )
                            )}
                        </SidebarMenu>
                    </SidebarGroupContent>
                </SidebarGroup>
            </SidebarContent>

            <SidebarRail />
        </Sidebar>
    );
}
