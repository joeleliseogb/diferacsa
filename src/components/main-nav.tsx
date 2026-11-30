'use client';

import {
  Archive,
  Banknote,
  BarChart3,
  Building2,
  Calculator,
  ChevronRight,
  ClipboardList,
  DatabaseZap,
  FileText,
  HardHat,
  LayoutGrid,
  MonitorCog,
  Package,
  Receipt,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Truck,
  UserCog,
  Users,
  Wrench,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,
} from '@/components/ui/sidebar';
import { useAuth } from '@/context/auth-context';
import { usePermissions } from '@/hooks/use-permissions';
import type { Permission } from '@/lib/auth-service';
import { UserRole } from '@/lib/user-service';
import { cn } from '@/lib/utils';

/**
 * Componente de navegación principal que se muestra en la barra lateral con estilo moderno inspirado en theme.jpeg.
 */
export function MainNav() {
  const pathname = usePathname();
  const { user } = useAuth();
  const { hasPermission, hasAnyPermission, loading } = usePermissions();
  const { state, isMobile } = useSidebar();
  const isCollapsed = !isMobile && state === 'collapsed';

  const mainMenuItems = [
    {
      href: '/dashboard',
      label: 'Dashboard',
      icon: LayoutGrid,
      permission: 'ver-dashboard' as Permission,
    },
    {
      href: '/tpv',
      label: 'Punto de Venta',
      icon: Calculator,
      permission: 'acceder-tpv' as Permission,
    },
    {
      href: '/customers',
      label: 'Clientes',
      icon: Users,
      permission: 'ver-clientes' as Permission,
    },
  ];

  const salesSubItems = [
    { href: '/orders', label: 'Pedidos', icon: Package, permission: 'ver-pedidos' as Permission },
    {
      href: '/quotes',
      label: 'Presupuestos',
      icon: ClipboardList,
      permission: 'ver-presupuestos' as Permission,
    },
    {
      href: '/deliveries',
      label: 'Entregas',
      icon: Truck,
      permission: 'ver-entregas' as Permission,
    },
    {
      href: '/reservations',
      label: 'Apartados y Encargos',
      icon: HardHat,
      permission: 'crear-apartados-encargos' as Permission,
    },
    {
      href: '/cash-register',
      label: 'Cajero',
      icon: Banknote,
      permission: 'acceder-caja' as Permission,
    },
  ];
  const salesPermissions = salesSubItems.map((item) => item.permission);

  const operationsItems = [
    {
      href: '/invoicing',
      label: 'Facturación',
      icon: FileText,
      permission: 'acceder-facturacion' as Permission,
    },
    {
      href: '/purchases',
      label: 'Compras',
      icon: Receipt,
      permission: 'ver-compras' as Permission,
    },
    {
      href: '/reports',
      label: 'Reportes y Estadísticas',
      icon: BarChart3,
      permission: 'ver-reportes' as Permission,
    },
  ];

  const managementItems = [
    {
      href: '/inventory',
      label: 'Inventario',
      icon: Archive,
      permission: 'ver-inventario' as Permission,
    },
    {
      href: '/suppliers',
      label: 'Proveedores',
      icon: Building2,
      permission: 'ver-proveedores' as Permission,
    },
    { href: '/repairs', label: 'Taller', icon: Wrench, permission: 'acceder-taller' as Permission },
  ];

  const settingsSubItems = [
    {
      href: '/settings/users',
      label: 'Seguridad, Usuarios y Roles',
      icon: UserCog,
      permission: 'gestionar-usuarios' as Permission,
    },
    {
      href: '/settings/audit',
      label: 'Bitácora de Auditoría',
      icon: ShieldCheck,
      permission: 'ver-auditoria' as Permission,
    },
    {
      href: '/settings/terminal',
      label: 'Terminal Local',
      icon: MonitorCog,
      permission: 'configurar-terminal-local' as Permission,
    },
    {
      href: '/settings/maintenance',
      label: 'Respaldos y Mantenimiento',
      icon: DatabaseZap,
      permission: 'ejecutar-mantenimiento' as Permission,
    },
  ];
  const settingsPermissions = [
    'acceder-configuracion' as Permission,
    ...settingsSubItems.map((item) => item.permission),
  ];

  const isSalesActive = salesSubItems.some((item) => pathname.startsWith(item.href));
  const isSettingsActive = pathname.startsWith('/settings');

  const [isSalesOpen, setIsSalesOpen] = useState(isSalesActive);
  const [isSettingsOpen, setIsSettingsOpen] = useState(isSettingsActive);

  useEffect(() => {
    if (isSalesActive) setIsSalesOpen(true);
  }, [isSalesActive]);

  useEffect(() => {
    if (isSettingsActive) setIsSettingsOpen(true);
  }, [isSettingsActive]);

  if (loading) {
    return null;
  }

  return (
    <div className="flex flex-col gap-1 px-1 group-data-[collapsible=icon]:px-0 group-data-[collapsible=icon]:items-center">
      {/* Grupo: Menú Principal */}
      <SidebarGroup className="p-0">
        <SidebarGroupLabel>Menú Principal</SidebarGroupLabel>
        <SidebarGroupContent>
          <SidebarMenu className="gap-1">
            {mainMenuItems.map(
              (item) =>
                hasPermission(item.permission) && (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton
                      asChild
                      isActive={
                        item.href === '/dashboard'
                          ? pathname === '/dashboard'
                          : pathname.startsWith(item.href)
                      }
                      tooltip={item.label}
                    >
                      <Link href={item.href}>
                        <item.icon className="w-4.5 h-4.5 flex-shrink-0" />
                        <span className="group-data-[collapsible=icon]:hidden">{item.label}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ),
            )}
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>

      {/* Grupo: Operaciones y Ventas */}
      <SidebarGroup className="p-0 mt-3 group-data-[collapsible=icon]:mt-1">
        <SidebarGroupLabel>Ventas y Finanzas</SidebarGroupLabel>
        <SidebarGroupContent>
          <SidebarMenu className="gap-1">
            {/* Módulo Desplegable de Ventas */}
            {hasAnyPermission(salesPermissions) &&
              (isCollapsed ? (
                <SidebarMenuItem>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <SidebarMenuButton
                        isActive={isSalesActive}
                        className="justify-center h-9 w-9 p-0 group-data-[collapsible=icon]:!p-0 cursor-pointer"
                      >
                        <ShoppingCart className="w-4.5 h-4.5 flex-shrink-0" />
                        <span className="sr-only">Ventas</span>
                      </SidebarMenuButton>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                      side="right"
                      align="start"
                      sideOffset={14}
                      className="w-56 p-1.5 shadow-2xl border border-border bg-card rounded-2xl z-50 animate-in fade-in-0 zoom-in-95 data-[side=right]:slide-in-from-left-2"
                    >
                      <DropdownMenuLabel className="flex items-center gap-2 text-xs font-bold px-2 py-1.5 text-foreground">
                        <ShoppingCart className="w-4 h-4 text-primary" />
                        <span>Ventas y Finanzas</span>
                      </DropdownMenuLabel>
                      <DropdownMenuSeparator className="my-1 opacity-60" />
                      {salesSubItems.map(
                        (item) =>
                          hasPermission(item.permission) && (
                            <DropdownMenuItem
                              key={item.href}
                              asChild
                              className="cursor-pointer rounded-xl py-2 px-2.5 my-0.5 focus:bg-primary/10"
                            >
                              <Link
                                href={item.href}
                                className={cn(
                                  'flex items-center gap-2.5 w-full text-xs font-medium transition-colors',
                                  pathname.startsWith(item.href)
                                    ? 'text-primary font-bold bg-primary/10'
                                    : 'text-foreground hover:text-primary',
                                )}
                              >
                                <item.icon
                                  className={cn(
                                    'w-4 h-4 flex-shrink-0',
                                    pathname.startsWith(item.href)
                                      ? 'text-primary'
                                      : 'text-muted-foreground',
                                  )}
                                />
                                <span>{item.label}</span>
                              </Link>
                            </DropdownMenuItem>
                          ),
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </SidebarMenuItem>
              ) : (
                <Collapsible asChild open={isSalesOpen} onOpenChange={setIsSalesOpen}>
                  <SidebarMenuItem>
                    <CollapsibleTrigger asChild>
                      <SidebarMenuButton
                        isActive={isSalesActive}
                        className="justify-between group-data-[collapsible=icon]:justify-center"
                        tooltip="Ventas"
                      >
                        <div className="flex items-center gap-2.5 group-data-[collapsible=icon]:gap-0">
                          <ShoppingCart className="w-4.5 h-4.5 flex-shrink-0" />
                          <span className="group-data-[collapsible=icon]:hidden">Ventas</span>
                        </div>
                        <ChevronRight
                          className={cn(
                            'h-4 w-4 transition-transform duration-200 text-muted-foreground group-data-[collapsible=icon]:hidden',
                            isSalesOpen && 'rotate-90 text-primary',
                          )}
                        />
                      </SidebarMenuButton>
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                      <SidebarMenuSub className="my-1 border-l-2 border-primary/20">
                        {salesSubItems.map(
                          (item) =>
                            hasPermission(item.permission) && (
                              <SidebarMenuSubItem key={item.href}>
                                <SidebarMenuSubButton
                                  asChild
                                  isActive={pathname.startsWith(item.href)}
                                >
                                  <Link href={item.href}>
                                    <item.icon className="w-4 h-4 flex-shrink-0" />
                                    <span>{item.label}</span>
                                  </Link>
                                </SidebarMenuSubButton>
                              </SidebarMenuSubItem>
                            ),
                        )}
                      </SidebarMenuSub>
                    </CollapsibleContent>
                  </SidebarMenuItem>
                </Collapsible>
              ))}

            {/* Facturación y Compras */}
            {operationsItems.map(
              (item) =>
                hasPermission(item.permission) && (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton
                      asChild
                      isActive={pathname.startsWith(item.href)}
                      tooltip={item.label}
                    >
                      <Link href={item.href}>
                        <item.icon className="w-4.5 h-4.5 flex-shrink-0" />
                        <span className="group-data-[collapsible=icon]:hidden">{item.label}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ),
            )}
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>

      {/* Grupo: Gestión y Almacén */}
      <SidebarGroup className="p-0 mt-3 group-data-[collapsible=icon]:mt-1">
        <SidebarGroupLabel>Gestión y Stock</SidebarGroupLabel>
        <SidebarGroupContent>
          <SidebarMenu className="gap-1">
            {managementItems.map(
              (item) =>
                hasPermission(item.permission) && (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton
                      asChild
                      isActive={pathname.startsWith(item.href)}
                      tooltip={item.label}
                    >
                      <Link href={item.href}>
                        <item.icon className="w-4.5 h-4.5 flex-shrink-0" />
                        <span className="group-data-[collapsible=icon]:hidden">{item.label}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ),
            )}
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>

      {/* Grupo: Sistema y Ajustes */}
      <SidebarGroup className="p-0 mt-3 group-data-[collapsible=icon]:mt-1">
        <SidebarGroupLabel>Sistema</SidebarGroupLabel>
        <SidebarGroupContent>
          <SidebarMenu className="gap-1">
            {hasAnyPermission(settingsPermissions) &&
              (isCollapsed ? (
                <SidebarMenuItem>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <SidebarMenuButton
                        isActive={isSettingsActive}
                        className="justify-center h-9 w-9 p-0 group-data-[collapsible=icon]:!p-0 cursor-pointer"
                      >
                        <Settings className="w-4.5 h-4.5 flex-shrink-0" />
                        <span className="sr-only">Configuración</span>
                      </SidebarMenuButton>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                      side="right"
                      align="start"
                      sideOffset={14}
                      className="w-56 p-1.5 shadow-2xl border border-border bg-card rounded-2xl z-50 animate-in fade-in-0 zoom-in-95 data-[side=right]:slide-in-from-left-2"
                    >
                      <DropdownMenuLabel className="flex items-center gap-2 text-xs font-bold px-2 py-1.5 text-foreground">
                        <Settings className="w-4 h-4 text-primary" />
                        <span>Sistema y Configuración</span>
                      </DropdownMenuLabel>
                      <DropdownMenuSeparator className="my-1 opacity-60" />
                      {hasPermission('acceder-configuracion') && (
                        <DropdownMenuItem
                          asChild
                          className="cursor-pointer rounded-xl py-2 px-2.5 my-0.5 focus:bg-primary/10"
                        >
                          <Link
                            href="/settings"
                            className={cn(
                              'flex items-center gap-2.5 w-full text-xs font-medium transition-colors',
                              pathname === '/settings'
                                ? 'text-primary font-bold bg-primary/10'
                                : 'text-foreground hover:text-primary',
                            )}
                          >
                            <Settings
                              className={cn(
                                'w-4 h-4 flex-shrink-0',
                                pathname === '/settings' ? 'text-primary' : 'text-muted-foreground',
                              )}
                            />
                            <span>General</span>
                          </Link>
                        </DropdownMenuItem>
                      )}
                      {settingsSubItems.map(
                        (item) =>
                          hasPermission(item.permission) && (
                            <DropdownMenuItem
                              key={item.href}
                              asChild
                              className="cursor-pointer rounded-xl py-2 px-2.5 my-0.5 focus:bg-primary/10"
                            >
                              <Link
                                href={item.href}
                                className={cn(
                                  'flex items-center gap-2.5 w-full text-xs font-medium transition-colors',
                                  pathname.startsWith(item.href)
                                    ? 'text-primary font-bold bg-primary/10'
                                    : 'text-foreground hover:text-primary',
                                )}
                              >
                                <item.icon
                                  className={cn(
                                    'w-4 h-4 flex-shrink-0',
                                    pathname.startsWith(item.href)
                                      ? 'text-primary'
                                      : 'text-muted-foreground',
                                  )}
                                />
                                <span>{item.label}</span>
                              </Link>
                            </DropdownMenuItem>
                          ),
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </SidebarMenuItem>
              ) : (
                <Collapsible asChild open={isSettingsOpen} onOpenChange={setIsSettingsOpen}>
                  <SidebarMenuItem>
                    <CollapsibleTrigger asChild>
                      <SidebarMenuButton
                        isActive={isSettingsActive}
                        className="justify-between group-data-[collapsible=icon]:justify-center"
                        tooltip="Configuración"
                      >
                        <div className="flex items-center gap-2.5 group-data-[collapsible=icon]:gap-0">
                          <Settings className="w-4.5 h-4.5 flex-shrink-0" />
                          <span className="group-data-[collapsible=icon]:hidden">
                            Configuración
                          </span>
                        </div>
                        <ChevronRight
                          className={cn(
                            'h-4 w-4 transition-transform duration-200 text-muted-foreground group-data-[collapsible=icon]:hidden',
                            isSettingsOpen && 'rotate-90 text-primary',
                          )}
                        />
                      </SidebarMenuButton>
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                      <SidebarMenuSub className="my-1 border-l-2 border-primary/20">
                        {hasPermission('acceder-configuracion') && (
                          <SidebarMenuSubItem>
                            <SidebarMenuSubButton asChild isActive={pathname === '/settings'}>
                              <Link href="/settings">
                                <span>General</span>
                              </Link>
                            </SidebarMenuSubButton>
                          </SidebarMenuSubItem>
                        )}
                        {settingsSubItems.map(
                          (item) =>
                            hasPermission(item.permission) && (
                              <SidebarMenuSubItem key={item.href}>
                                <SidebarMenuSubButton
                                  asChild
                                  isActive={pathname.startsWith(item.href)}
                                >
                                  <Link href={item.href}>
                                    <item.icon className="w-4 h-4 flex-shrink-0" />
                                    <span>{item.label}</span>
                                  </Link>
                                </SidebarMenuSubButton>
                              </SidebarMenuSubItem>
                            ),
                        )}
                      </SidebarMenuSub>
                    </CollapsibleContent>
                  </SidebarMenuItem>
                </Collapsible>
              ))}
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>
    </div>
  );
}
