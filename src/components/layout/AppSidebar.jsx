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
    SidebarMenuAction,
    SidebarMenuButton,
    SidebarMenuItem,
    SidebarMenuSub,
    SidebarMenuSubButton,
    SidebarMenuSubItem,
    SidebarRail,
    useSidebar,
} from '@/components/ui/sidebar';

// Edita aquí las secciones del menú.
// - Con subdivisiones: usa `base` + `items`. Al hacer clic en la sección se
//   abre su índice (`index`, o `base` si no se indica) y se despliegan sus
//   subdivisiones; la flecha solo pliega o despliega.
// - Sin subdivisiones (enlace directo): usa solo `to`.
const sections = [
    {
        label: 'Inicio',
        icon: LayoutDashboard,
        to: '/',
    },
    {
        label: 'Punto de venta',
        icon: ShoppingCart,
        base: '/orders',
        items: [
            { to: '/orders', label: 'Historial' },
            { to: '/orders/new', label: 'Nueva orden' },
            // { to: '/orders/corte', label: 'Corte de caja' },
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

/** Ruta a la que lleva el clic en una sección con subdivisiones. */
const sectionIndex = (section) => section.index ?? section.base;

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
    const { state, setOpen: setSidebarOpen } = useSidebar();
    const active = isSectionActive(pathname, section);
    const [open, setOpen] = useState(active);

    // Al entrar a la sección por cualquier camino (otro enlace, el navegador),
    // se despliega. Se ajusta durante el render para no esperar a un efecto.
    const [wasActive, setWasActive] = useState(active);
    if (active !== wasActive) {
        setWasActive(active);
        if (active) setOpen(true);
    }

    return (
        <Collapsible
            open={open}
            onOpenChange={setOpen}
            render={<SidebarMenuItem />}
        >
            {/* Clic en la sección: abre su índice y despliega sus subdivisiones */}
            <SidebarMenuButton
                render={<NavLink to={sectionIndex(section)} />}
                tooltip={label}
                isActive={active}
                onClick={() => {
                    // En modo íconos, se expande para que se vean las subdivisiones
                    if (state === 'collapsed') setSidebarOpen(true);
                    setOpen(true);
                }}
                className="pr-8 group-data-[collapsible=icon]:data-active:bg-sidebar-primary group-data-[collapsible=icon]:data-active:text-sidebar-primary-foreground"
            >
                <Icon />
                <span>{label}</span>
            </SidebarMenuButton>
            <CollapsibleTrigger
                render={
                    <SidebarMenuAction
                        aria-label={`${open ? 'Ocultar' : 'Mostrar'} ${label}`}
                    />
                }
                className="data-[panel-open]:[&>svg]:rotate-90"
            >
                <ChevronRight className="transition-transform duration-200" />
            </CollapsibleTrigger>

            <CollapsibleContent>
                <SidebarMenuSub>
                    {items.map((item) => (
                        <SubLink
                            key={item.to}
                            item={item}
                            pathname={pathname}
                        />
                    ))}
                </SidebarMenuSub>
            </CollapsibleContent>
        </Collapsible>
    );
}

function SubLink({ item, pathname }) {
    const { setOpenMobile } = useSidebar();
    return (
        <SidebarMenuSubItem>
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
