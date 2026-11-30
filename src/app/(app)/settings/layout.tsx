'use client';

import { DatabaseZap, MonitorCog, Settings, ShieldCheck, UserCog } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { usePermissions } from '@/hooks/use-permissions';

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { hasPermission, hasAnyPermission } = usePermissions();

  const getActiveTab = () => {
    if (pathname.includes('/settings/users')) return 'users';
    if (pathname.includes('/settings/audit')) return 'audit';
    if (pathname.includes('/settings/terminal')) return 'terminal';
    if (pathname.includes('/settings/maintenance')) return 'maintenance';
    return 'general';
  };

  const activeTab = getActiveTab();

  const handleTabChange = (value: string) => {
    const path = value === 'general' ? '/settings' : `/settings/${value}`;
    router.push(path);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold font-headline tracking-tight">
          Configuración y Seguridad
        </h1>
      </div>

      <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full">
        <TabsList className="flex flex-wrap h-auto gap-1">
          {hasPermission('acceder-configuracion') && (
            <TabsTrigger value="general">
              <Settings className="mr-2 h-4 w-4" />
              General
            </TabsTrigger>
          )}
          {hasPermission('gestionar-usuarios') && (
            <TabsTrigger value="users">
              <UserCog className="mr-2 h-4 w-4" />
              Usuarios, Roles y Privilegios
            </TabsTrigger>
          )}
          {hasPermission('ver-auditoria') && (
            <TabsTrigger value="audit">
              <ShieldCheck className="mr-2 h-4 w-4 text-indigo-500" />
              Bitácora Forense
            </TabsTrigger>
          )}
          {hasPermission('configurar-terminal-local') && (
            <TabsTrigger value="terminal">
              <MonitorCog className="mr-2 h-4 w-4" />
              Terminal Local
            </TabsTrigger>
          )}
          {hasAnyPermission([
            'ejecutar-mantenimiento',
            'exportar-backup-bd',
            'restaurar-backup-bd',
          ]) && (
            <TabsTrigger value="maintenance">
              <DatabaseZap className="mr-2 h-4 w-4" />
              Respaldos y Mantenimiento
            </TabsTrigger>
          )}
        </TabsList>
      </Tabs>

      {children}
    </div>
  );
}
