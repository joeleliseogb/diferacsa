'use client';

import {
  AlertTriangle,
  Archive,
  Banknote,
  Building2,
  Calculator,
  CheckSquare,
  ChevronDown,
  ClipboardList,
  Eye,
  EyeOff,
  FileText,
  KeyRound,
  LayoutGrid,
  LogOut,
  Pencil,
  PlusCircle,
  Search,
  Settings as SettingsIcon,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Square,
  Trash2,
  Truck,
  Users as UsersIcon,
  Wrench,
} from 'lucide-react';
import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useToast } from '@/hooks/use-toast';
import {
  ALL_ROLES,
  allPermissions,
  fetchPermissionsMatrix,
  type Permission,
  permissionDefinitions,
  permissionModulesOrder,
  saveRolePermissions,
  type UserRole,
} from '@/lib/auth-service';
import { deleteUser, getUsers, revokeUserSessions, saveUser, type User } from '@/lib/user-service';
import { cn } from '@/lib/utils';

interface BranchOption {
  id: string;
  code: string;
  name: string;
}

export default function UsersSecurityPage() {
  const { toast } = useToast();
  const tableCaptionId = useId();

  const [users, setUsers] = useState<User[]>([]);
  const [branches, setBranches] = useState<BranchOption[]>([
    { id: 'branch-matriz', code: 'MATRIZ', name: 'Casa Matriz - Ferretería González (Tacaná)' },
    { id: 'branch-sucursal-2', code: 'SUJCHAY', name: 'Sucursal 2 (Sujchay)' },
  ]);
  const [permissionsByRole, setPermissionsByRole] = useState<Record<UserRole, Permission[]> | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [savingPerms, setSavingPerms] = useState(false);
  const [savingUser, setSavingUser] = useState(false);

  // Filtros de usuarios
  const [userSearch, setUserSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [branchFilter, setBranchFilter] = useState<string>('all');

  // Editor de usuario
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [editingUser, setEditingUser] = useState<Partial<User> | null>(null);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [formError, setFormError] = useState('');

  // Matriz de permisos
  const [selectedRole, setSelectedRole] = useState<UserRole>('Vendedor');
  const [permSearch, setPermSearch] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [usersData, matrix, branchesRes] = await Promise.all([
        getUsers(),
        fetchPermissionsMatrix(true),
        fetch('/api/branches', { cache: 'no-store' })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
      ]);

      setUsers(usersData);
      setPermissionsByRole(matrix);
      if (branchesRes?.items?.length) {
        setBranches(
          branchesRes.items.map((b: { id: string; code: string; name: string }) => ({
            id: b.id,
            code: b.code,
            name: b.name,
          })),
        );
      }
    } catch (error) {
      toast({
        title: 'Error de carga',
        description:
          error instanceof Error ? error.message : 'No se pudieron cargar los datos de seguridad.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (branchFilter !== 'all' && u.branchId !== branchFilter) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.username || '').toLowerCase().includes(q)
      );
    });
  }, [users, userSearch, roleFilter, branchFilter]);

  const roleCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const u of users) {
      counts.set(u.role, (counts.get(u.role) || 0) + 1);
    }
    return counts;
  }, [users]);

  const handleAddNewUser = () => {
    setIsCreating(true);
    setFormError('');
    setShowNewPassword(false);
    setEditingUser({
      name: '',
      username: '',
      email: '',
      role: 'Vendedor',
      branchId: branches[0]?.id || 'branch-matriz',
      branchScope: 'own_branch',
      isActive: true,
      password: '',
      pin: '',
    });
    setIsDialogOpen(true);
  };

  const handleEditUser = (u: User) => {
    setIsCreating(false);
    setFormError('');
    setShowNewPassword(false);
    setEditingUser({
      id: u.id,
      name: u.name,
      username: u.username || '',
      email: u.email,
      role: u.role,
      branchId: u.branchId || 'branch-matriz',
      branchScope: u.branchScope || 'own_branch',
      isActive: u.isActive !== false,
      password: '',
      pin: '',
    });
    setIsDialogOpen(true);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser?.name?.trim() || !editingUser?.email?.trim() || !editingUser?.role) {
      setFormError('Completa el nombre, correo electrónico y rol del usuario.');
      return;
    }

    if (isCreating && (!editingUser.password || editingUser.password.length < 4)) {
      setFormError('Define una contraseña inicial de al menos 4 caracteres.');
      return;
    }

    if (isCreating && (!editingUser.pin || !/^\d{4,8}$/.test(editingUser.pin))) {
      setFormError('Define un PIN numérico de 4 a 8 dígitos para el nuevo usuario.');
      return;
    }

    if (!isCreating && editingUser.pin && !/^\d{4,8}$/.test(editingUser.pin)) {
      setFormError('El nuevo PIN debe contener únicamente entre 4 y 8 dígitos.');
      return;
    }

    setSavingUser(true);
    setFormError('');
    try {
      const targetId = editingUser.id || `usr-${Date.now()}`;
      const selectedBranch = branches.find((b) => b.id === editingUser.branchId);

      await saveUser({
        id: targetId,
        name: editingUser.name.trim(),
        username: editingUser.username?.trim() || undefined,
        email: editingUser.email.trim().toLowerCase(),
        role: editingUser.role as UserRole,
        branchId: editingUser.branchId || 'branch-matriz',
        branchName: selectedBranch?.name || 'Casa Matriz',
        branchScope: editingUser.branchScope || 'own_branch',
        isActive: editingUser.isActive !== false,
        ...(editingUser.password ? { password: editingUser.password } : {}),
        ...(editingUser.pin ? { pin: editingUser.pin } : {}),
      });

      toast({
        title: isCreating ? 'Usuario creado' : 'Cuenta actualizada',
        description:
          'Los datos de acceso, rol y credenciales cifradas (scrypt) fueron guardados en SQLite.',
      });
      setIsDialogOpen(false);
      setEditingUser(null);
      await loadData();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'No se pudo guardar el usuario.');
    } finally {
      setSavingUser(false);
    }
  };

  const handleDeleteUser = async (userId: string) => {
    try {
      await deleteUser(userId);
      toast({
        title: 'Usuario eliminado',
        description: 'La cuenta fue eliminada y registrada en la bitácora de auditoría.',
      });
      await loadData();
    } catch (error) {
      toast({
        title: 'No se pudo eliminar',
        description: error instanceof Error ? error.message : 'Error al eliminar usuario.',
        variant: 'destructive',
      });
    }
  };

  const handleRevokeSessions = async (u: User) => {
    try {
      await revokeUserSessions(u.id);
      toast({
        title: 'Sesiones revocadas',
        description: `Se invalidaron inmediatamente todas las sesiones abiertas de ${u.name}.`,
      });
      await loadData();
    } catch (error) {
      toast({
        title: 'Error al revocar sesiones',
        description: error instanceof Error ? error.message : 'Error inesperado.',
        variant: 'destructive',
      });
    }
  };

  const isImmutableAdmin = selectedRole === 'Admin';
  const currentRolePerms = permissionsByRole?.[selectedRole] || [];

  const handlePermissionToggle = (permission: Permission, checked: boolean) => {
    if (!permissionsByRole || isImmutableAdmin) return;
    const next = new Set(permissionsByRole[selectedRole] || []);
    if (checked) next.add(permission);
    else next.delete(permission);

    setPermissionsByRole({
      ...permissionsByRole,
      [selectedRole]: Array.from(next),
    });
  };

  const handleToggleModule = (modulePerms: Permission[], enable: boolean) => {
    if (!permissionsByRole || isImmutableAdmin) return;
    const next = new Set(permissionsByRole[selectedRole] || []);
    for (const p of modulePerms) {
      if (enable) next.add(p);
      else next.delete(p);
    }
    setPermissionsByRole({
      ...permissionsByRole,
      [selectedRole]: Array.from(next),
    });
  };

  const handleSaveRolePermissions = async () => {
    if (!permissionsByRole || isImmutableAdmin) return;
    setSavingPerms(true);
    try {
      const updated = await saveRolePermissions(selectedRole, currentRolePerms);
      setPermissionsByRole(updated);
      toast({
        title: 'Matriz RBAC guardada en servidor',
        description: `Los privilegios de "${selectedRole}" ya aplican en el menú y en los endpoints API.`,
      });
    } catch (error) {
      toast({
        title: 'Error al guardar permisos',
        description: error instanceof Error ? error.message : 'No se pudo actualizar el rol.',
        variant: 'destructive',
      });
    } finally {
      setSavingPerms(false);
    }
  };

  const permissionGroups = useMemo(() => {
    const q = permSearch.trim().toLowerCase();
    const groups: Record<string, Permission[]> = {};
    for (const mod of permissionModulesOrder) {
      groups[mod] = [];
    }
    for (const perm of allPermissions) {
      const def = permissionDefinitions[perm];
      if (
        q &&
        !def.label.toLowerCase().includes(q) &&
        !def.description.toLowerCase().includes(q) &&
        !perm.toLowerCase().includes(q) &&
        !def.module.toLowerCase().includes(q)
      ) {
        continue;
      }
      groups[def.module].push(perm);
    }
    return Object.fromEntries(Object.entries(groups).filter(([, list]) => list.length > 0));
  }, [permSearch]);

  const getModuleIcon = (moduleName: string) => {
    if (moduleName.includes('TPV')) return <Calculator className="h-4 w-4 text-orange-600" />;
    if (moduleName.includes('Caja')) return <Banknote className="h-4 w-4 text-emerald-600" />;
    if (moduleName.includes('FEL')) return <FileText className="h-4 w-4 text-violet-600" />;
    if (moduleName.includes('Inventario')) return <Archive className="h-4 w-4 text-blue-600" />;
    if (moduleName.includes('Entregas')) return <Truck className="h-4 w-4 text-indigo-600" />;
    if (moduleName.includes('Clientes')) return <UsersIcon className="h-4 w-4 text-cyan-600" />;
    if (moduleName.includes('Ventas')) return <ClipboardList className="h-4 w-4 text-amber-600" />;
    if (moduleName.includes('Compras')) return <ShoppingBag className="h-4 w-4 text-teal-600" />;
    if (moduleName.includes('Taller')) return <Wrench className="h-4 w-4 text-rose-500" />;
    if (moduleName.includes('Dashboard')) return <LayoutGrid className="h-4 w-4 text-sky-500" />;
    if (moduleName.includes('Recursos Humanos'))
      return <Building2 className="h-4 w-4 text-fuchsia-600" />;
    if (moduleName.includes('Auditoría')) return <ShieldCheck className="h-4 w-4 text-red-600" />;
    return <SettingsIcon className="h-4 w-4 text-slate-500" />;
  };

  return (
    <div className="space-y-6 min-w-0 max-w-full">
      {/* Nota de separación arquitectónica: Seguridad vs RRHH */}
      <div className="flex items-start gap-3 rounded-xl border border-primary/20 bg-primary/5 p-3.5 text-xs text-muted-foreground">
        <ShieldCheck className="h-4 w-4 text-primary shrink-0 mt-0.5" />
        <div>
          <strong className="text-foreground">
            Centro de Identidad, Roles y Control de Acceso (RBAC):
          </strong>{' '}
          Esta sección administra exclusivamente cuentas de acceso, sucursal asignada, alcance
          multisede, revocación de sesiones y privilegios de servidor. Las compensaciones, salarios
          y liquidaciones de planilla se gestionan por separado en el módulo dedicado de Recursos
          Humanos y Nómina.
        </div>
      </div>

      {/* 1. Directorio de Cuentas y Acceso */}
      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <CardTitle className="flex items-center gap-2">
                <UsersIcon className="h-5 w-5 text-primary" />
                Cuentas de Usuario y Asignación de Sucursal ({filteredUsers.length}/{users.length})
              </CardTitle>
              <CardDescription>
                Contraseñas y PINs cifrados con <code className="text-xs">scrypt</code> en servidor.
                Cambiar el rol o desactivar una cuenta revoca automáticamente sesiones previas.
              </CardDescription>
            </div>
            <Button type="button" onClick={handleAddNewUser}>
              <PlusCircle className="mr-2 h-4 w-4" />
              Crear Usuario
            </Button>
          </div>

          <search className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                type="search"
                aria-label="Buscar usuario por nombre, usuario o correo"
                placeholder="Buscar por nombre, usuario o correo..."
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                className="pl-9"
              />
            </div>

            <Select value={branchFilter} onValueChange={setBranchFilter}>
              <SelectTrigger aria-label="Filtrar por sucursal">
                <SelectValue placeholder="Todas las sucursales" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas las sucursales</SelectItem>
                {branches.map((b) => (
                  <SelectItem key={b.id} value={b.id}>
                    {b.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={roleFilter} onValueChange={setRoleFilter}>
              <SelectTrigger aria-label="Filtrar por rol">
                <SelectValue placeholder="Todos los roles" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos los roles</SelectItem>
                {ALL_ROLES.map((r) => (
                  <SelectItem key={r} value={r}>
                    {r} ({roleCounts.get(r) || 0})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </search>
        </CardHeader>

        <CardContent className="min-w-0">
          <section
            // biome-ignore lint/a11y/noNoninteractiveTabindex: Required by modern-web-guidance responsive-table for keyboard table scrolling
            tabIndex={0}
            aria-labelledby={tableCaptionId}
            className="w-full overflow-x-auto overflow-y-auto max-h-[520px] rounded-lg border"
          >
            <Table>
              <caption id={tableCaptionId} className="sr-only">
                Directorio de usuarios, roles, sucursales y estado de acceso
              </caption>
              <TableHeader className="sticky top-0 z-10 bg-card shadow-sm">
                <TableRow>
                  <TableHead>Colaborador y Acceso</TableHead>
                  <TableHead>Rol Asignado</TableHead>
                  <TableHead>Sucursal y Alcance</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead className="text-right">Seguridad y Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  ['sk-1', 'sk-2', 'sk-3', 'sk-4', 'sk-5'].map((skKey) => (
                    <TableRow key={skKey}>
                      <TableCell>
                        <Skeleton className="h-4 w-44" />
                      </TableCell>
                      <TableCell>
                        <Skeleton className="h-4 w-28" />
                      </TableCell>
                      <TableCell>
                        <Skeleton className="h-4 w-36" />
                      </TableCell>
                      <TableCell>
                        <Skeleton className="h-5 w-16" />
                      </TableCell>
                      <TableCell className="text-right">
                        <Skeleton className="h-8 w-24 ml-auto" />
                      </TableCell>
                    </TableRow>
                  ))
                ) : filteredUsers.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                      No hay usuarios que coincidan con los filtros actuales.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredUsers.map((u) => {
                    const active = u.isActive !== false;
                    const isAllBranches = u.branchScope === 'all_branches';
                    return (
                      <TableRow key={u.id} className={cn(!active && 'opacity-60')}>
                        <TableCell className="whitespace-nowrap">
                          <div className="font-semibold text-sm">{u.name}</div>
                          <div className="text-xs text-muted-foreground">
                            @{u.username || 'sin-usuario'} · {u.email}
                          </div>
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          <Badge
                            variant={u.role === 'Admin' ? 'default' : 'secondary'}
                            className="font-medium"
                          >
                            {u.role}
                          </Badge>
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          <div className="text-sm font-medium">{u.branchName || 'Casa Matriz'}</div>
                          <div className="text-[11px] text-muted-foreground">
                            {isAllBranches
                              ? 'Alcance: Todas las sucursales'
                              : 'Alcance: Solo su sucursal'}
                          </div>
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          <Badge variant={active ? 'outline' : 'destructive'}>
                            {active ? 'Activo' : 'Desactivado'}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => handleEditUser(u)}
                              title="Editar cuenta, rol o restablecer contraseña/PIN"
                            >
                              <Pencil className="h-4 w-4 mr-1" />
                              Editar
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => handleRevokeSessions(u)}
                              title="Cerrar remotamente todas las sesiones activas de este usuario"
                            >
                              <LogOut className="h-4 w-4 text-amber-600" />
                            </Button>
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  title="Eliminar usuario"
                                >
                                  <Trash2 className="h-4 w-4 text-destructive" />
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>
                                    ¿Eliminar la cuenta de {u.name}?
                                  </AlertDialogTitle>
                                  <AlertDialogDescription>
                                    Esta acción elimina el acceso del usuario de forma permanente.
                                    Si solo deseas suspenderlo conservando su historial, edita la
                                    cuenta y desactiva su estado.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                  <AlertDialogAction onClick={() => handleDeleteUser(u.id)}>
                                    Eliminar cuenta
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </section>
        </CardContent>
      </Card>

      {/* 2. Matriz Completa de Roles y Privilegios (Persistida en SQLite) */}
      <Card>
        <CardHeader>
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-primary" />
                Matriz Completa de Roles y Privilegios ({allPermissions.length} privilegios en{' '}
                {permissionModulesOrder.length} módulos)
              </CardTitle>
              <CardDescription>
                Configura exactamente qué pantallas, acciones y escenarios críticos puede ejecutar
                cada rol. Se aplica tanto en interfaz como en el backend.
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Select
                value={selectedRole}
                onValueChange={(val) => setSelectedRole(val as UserRole)}
              >
                <SelectTrigger className="w-full sm:w-56" aria-label="Seleccionar rol a configurar">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ALL_ROLES.map((r) => (
                    <SelectItem key={r} value={r}>
                      {r} ({permissionsByRole?.[r]?.length ?? 0}/{allPermissions.length})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <div className="relative flex-1 min-w-[200px] sm:flex-initial">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  type="search"
                  aria-label="Filtrar privilegios por palabra clave"
                  placeholder="Filtrar privilegios (ej. FEL, costos, backup)..."
                  value={permSearch}
                  onChange={(e) => setPermSearch(e.target.value)}
                  className="pl-9 w-full sm:w-60"
                />
              </div>
            </div>
          </div>

          {isImmutableAdmin && (
            <div className="mt-3 flex items-center gap-2 rounded-lg border border-amber-300/60 bg-amber-50 dark:bg-amber-950/30 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span>
                El rol <strong>Admin</strong> posee control total permanente sobre los{' '}
                {allPermissions.length} privilegios del ERP y no puede restringirse para evitar
                bloqueos administrativos.
              </span>
            </div>
          )}
        </CardHeader>

        <CardContent className="space-y-3">
          {Object.entries(permissionGroups).map(([moduleName, perms]) => {
            const activeCount = perms.filter((p) => currentRolePerms.includes(p)).length;
            const allChecked = activeCount === perms.length;

            return (
              <Collapsible key={moduleName} defaultOpen={Boolean(permSearch)}>
                <div className="rounded-xl border bg-card">
                  <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                    <CollapsibleTrigger asChild>
                      <button
                        type="button"
                        className="flex items-center gap-2.5 text-left font-semibold text-sm hover:text-primary transition-colors flex-1 min-w-[200px]"
                      >
                        <ChevronDown className="h-4 w-4 text-muted-foreground" />
                        {getModuleIcon(moduleName)}
                        <span>{moduleName}</span>
                        <Badge variant="secondary" className="text-[11px] font-mono">
                          {activeCount}/{perms.length}
                        </Badge>
                      </button>
                    </CollapsibleTrigger>

                    {!isImmutableAdmin && (
                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-7 text-xs"
                          disabled={allChecked}
                          onClick={() => handleToggleModule(perms, true)}
                        >
                          <CheckSquare className="h-3.5 w-3.5 mr-1" />
                          Todos
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-7 text-xs"
                          disabled={activeCount === 0}
                          onClick={() => handleToggleModule(perms, false)}
                        >
                          <Square className="h-3.5 w-3.5 mr-1" />
                          Ninguno
                        </Button>
                      </div>
                    )}
                  </div>

                  <CollapsibleContent>
                    <div className="border-t px-4 py-3 grid grid-cols-1 md:grid-cols-2 gap-3 bg-muted/20">
                      {perms.map((perm) => {
                        const def = permissionDefinitions[perm];
                        const checked = isImmutableAdmin || currentRolePerms.includes(perm);
                        const checkboxId = `perm-${selectedRole}-${perm}`;
                        return (
                          <div
                            key={perm}
                            className="flex items-start gap-2.5 rounded-lg border bg-card p-3"
                          >
                            <Checkbox
                              id={checkboxId}
                              checked={checked}
                              disabled={isImmutableAdmin}
                              onCheckedChange={(val) => handlePermissionToggle(perm, Boolean(val))}
                              className="mt-0.5"
                            />
                            <div className="space-y-0.5 min-w-0">
                              <Label
                                htmlFor={checkboxId}
                                className="text-xs font-semibold leading-snug cursor-pointer flex items-center gap-1.5 flex-wrap"
                              >
                                <span>{def.label}</span>
                                {def.critical && (
                                  <Badge
                                    variant="outline"
                                    className="text-[10px] px-1.5 py-0 border-amber-400 text-amber-700 dark:text-amber-300"
                                  >
                                    Crítico
                                  </Badge>
                                )}
                              </Label>
                              <p className="text-[11px] text-muted-foreground leading-relaxed">
                                {def.description}
                              </p>
                              <code className="text-[10px] text-muted-foreground/80">{perm}</code>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </CollapsibleContent>
                </div>
              </Collapsible>
            );
          })}
        </CardContent>

        <CardFooter className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t pt-4">
          <p className="text-xs text-muted-foreground">
            Rol seleccionado: <strong>{selectedRole}</strong> ·{' '}
            <strong>{currentRolePerms.length}</strong> de {allPermissions.length} privilegios
            activos.
          </p>
          <Button
            type="button"
            disabled={isImmutableAdmin || savingPerms}
            onClick={handleSaveRolePermissions}
          >
            {savingPerms ? 'Guardando en SQLite...' : `Guardar Privilegios de ${selectedRole}`}
          </Button>
        </CardFooter>
      </Card>

      {/* Modal de Creación / Edición de Cuenta */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>
              {isCreating ? 'Crear Nueva Cuenta de Usuario' : `Editar Cuenta: ${editingUser?.name}`}
            </DialogTitle>
            <DialogDescription>
              Configura identidad, rol, sucursal asignada y credenciales seguras. Deja contraseña y
              PIN en blanco al editar si no deseas cambiarlos.
            </DialogDescription>
          </DialogHeader>

          {editingUser && (
            <form onSubmit={handleSaveUser} className="space-y-4">
              {formError && (
                <div
                  role="alert"
                  className="flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive font-medium"
                >
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="user-name">Nombre Completo *</Label>
                  <Input
                    id="user-name"
                    name="name"
                    autoComplete="name"
                    required
                    value={editingUser.name || ''}
                    onChange={(e) => setEditingUser((prev) => ({ ...prev, name: e.target.value }))}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="user-username">Usuario de Acceso</Label>
                  <Input
                    id="user-username"
                    name="username"
                    autoComplete="username"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    placeholder="ej. yengly"
                    value={editingUser.username || ''}
                    onChange={(e) =>
                      setEditingUser((prev) => ({ ...prev, username: e.target.value }))
                    }
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="user-email">Correo Electrónico *</Label>
                  <Input
                    id="user-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    required
                    value={editingUser.email || ''}
                    onChange={(e) => setEditingUser((prev) => ({ ...prev, email: e.target.value }))}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="user-role">Rol en el Sistema *</Label>
                  <Select
                    value={editingUser.role || 'Vendedor'}
                    onValueChange={(val) =>
                      setEditingUser((prev) => ({ ...prev, role: val as UserRole }))
                    }
                  >
                    <SelectTrigger id="user-role">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ALL_ROLES.map((r) => (
                        <SelectItem key={r} value={r}>
                          {r}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="user-branch">Sucursal Principal *</Label>
                  <Select
                    value={editingUser.branchId || 'branch-matriz'}
                    onValueChange={(val) => setEditingUser((prev) => ({ ...prev, branchId: val }))}
                  >
                    <SelectTrigger id="user-branch">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {branches.map((b) => (
                        <SelectItem key={b.id} value={b.id}>
                          {b.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="user-scope">Alcance de Sucursales</Label>
                  <Select
                    value={editingUser.branchScope || 'own_branch'}
                    onValueChange={(val) =>
                      setEditingUser((prev) => ({
                        ...prev,
                        branchScope: val as 'own_branch' | 'all_branches',
                      }))
                    }
                  >
                    <SelectTrigger id="user-scope">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="own_branch">Solo su sucursal asignada</SelectItem>
                      <SelectItem value="all_branches">Todas las sucursales (Multisede)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-center justify-between rounded-lg border px-3 py-2 self-end">
                  <Label htmlFor="user-active" className="text-xs font-medium cursor-pointer">
                    Cuenta Activa
                  </Label>
                  <Switch
                    id="user-active"
                    checked={editingUser.isActive !== false}
                    onCheckedChange={(checked) =>
                      setEditingUser((prev) => ({ ...prev, isActive: checked }))
                    }
                  />
                </div>
              </div>

              <fieldset className="rounded-lg border p-3.5 space-y-3 bg-muted/20">
                <legend className="text-xs font-semibold px-1 flex items-center gap-1.5">
                  <KeyRound className="h-3.5 w-3.5 text-primary" />
                  Credenciales ({isCreating ? 'Obligatorias' : 'Opcional — solo para restablecer'})
                </legend>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="user-password" className="text-xs">
                      Contraseña {isCreating ? '*' : '(nueva)'}
                    </Label>
                    <div className="relative">
                      <Input
                        id="user-password"
                        name="new-password"
                        type={showNewPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        minLength={4}
                        required={isCreating}
                        placeholder={isCreating ? 'Mínimo 4 caracteres' : 'Sin cambios'}
                        value={editingUser.password || ''}
                        onChange={(e) =>
                          setEditingUser((prev) => ({ ...prev, password: e.target.value }))
                        }
                        className="pr-9"
                      />
                      <button
                        type="button"
                        aria-pressed={showNewPassword}
                        aria-label={showNewPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                        onClick={() => setShowNewPassword((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      >
                        {showNewPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="user-pin" className="text-xs">
                      PIN de Mostrador / Supervisor {isCreating ? '*' : '(nuevo)'}
                    </Label>
                    <Input
                      id="user-pin"
                      name="pin"
                      type="password"
                      inputMode="numeric"
                      pattern="\d{4,8}"
                      maxLength={8}
                      autoComplete="off"
                      required={isCreating}
                      placeholder={isCreating ? '4 a 8 dígitos' : 'Sin cambios'}
                      value={editingUser.pin || ''}
                      onChange={(e) =>
                        setEditingUser((prev) => ({
                          ...prev,
                          pin: e.target.value.replace(/\D/g, ''),
                        }))
                      }
                    />
                  </div>
                </div>
              </fieldset>

              <DialogFooter>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setIsDialogOpen(false)}
                  disabled={savingUser}
                >
                  Cancelar
                </Button>
                <Button type="submit" disabled={savingUser}>
                  {savingUser ? 'Guardando...' : 'Guardar Cuenta Segura'}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
