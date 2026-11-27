'use client';

import { useState, useEffect, useMemo } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { getUsers, saveUser, deleteUser, type User, type UserRole } from '@/lib/user-service';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { PlusCircle, Pencil, Trash2, ShieldCheck, ShieldAlert, Calculator, Banknote, Warehouse, Truck, FileText, Users as UsersIcon, ClipboardList, ShoppingBag, Wrench, LayoutGrid, Settings as SettingsIcon, CheckSquare, Square } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { getSettings, saveSettings, type Settings } from '@/lib/servicios';
import { allPermissions, permissionDefinitions, permissionModulesOrder, type Permission } from '@/lib/auth-service';
import { Checkbox } from '@/components/ui/checkbox';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

export default function UsersPage() {
    const { toast } = useToast();
    const [users, setUsers] = useState<User[]>([]);
    const [loading, setLoading] = useState(true);
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [editingUser, setEditingUser] = useState<Partial<User> | null>(null);
    const [settings, setSettings] = useState<Settings | null>(null);
    const [selectedRoleForPermissions, setSelectedRoleForPermissions] = useState<UserRole>('Vendedor');

    async function loadData() {
        setLoading(true);
        const [usersData, settingsData] = await Promise.all([
            getUsers(),
            getSettings()
        ]);
        setUsers(usersData);
        setSettings(settingsData);
        setLoading(false);
    }

    useEffect(() => {
        loadData();
    }, []);

    const handleAddNewUser = () => {
        setEditingUser({ name: '', email: '', role: 'Vendedor' });
        setIsDialogOpen(true);
    };

    const handleEditUser = (user: User) => {
        setEditingUser({ ...user });
        setIsDialogOpen(true);
    };

    const handleDeleteUser = async (userId: string) => {
        await deleteUser(userId);
        toast({ title: 'Usuario Eliminado', description: 'El usuario ha sido eliminado correctamente.' });
        loadData();
    };

    const handleSaveUser = async () => {
        if (!editingUser || !editingUser.name || !editingUser.email || !editingUser.role) {
            toast({ title: "Datos incompletos", description: "Por favor, rellena todos los campos.", variant: "destructive" });
            return;
        }

        const userToSave: User = {
            id: editingUser.id || Date.now().toString(),
            name: editingUser.name,
            email: editingUser.email,
            role: editingUser.role as UserRole,
        };

        await saveUser(userToSave);
        toast({ title: 'Usuario Guardado', description: 'Los datos del usuario se han guardado correctamente.' });
        setIsDialogOpen(false);
        setEditingUser(null);
        loadData();
    };

    const isImmutableAdminRole = selectedRoleForPermissions === 'Admin' || selectedRoleForPermissions === 'Gerente General';

    const handlePermissionChange = (permission: Permission, checked: boolean) => {
        if (!settings || isImmutableAdminRole) return;
        const currentPermissions = new Set(settings.permissionsByRole[selectedRoleForPermissions] || []);
        if (checked) {
            currentPermissions.add(permission);
        } else {
            currentPermissions.delete(permission);
        }
        setSettings(prev => prev ? {
            ...prev,
            permissionsByRole: {
                ...prev.permissionsByRole,
                [selectedRoleForPermissions]: Array.from(currentPermissions)
            }
        } : null);
    };

    const handleToggleAllInModule = (modulePermissions: Permission[], targetState: boolean) => {
        if (!settings || isImmutableAdminRole) return;
        const currentPermissions = new Set(settings.permissionsByRole[selectedRoleForPermissions] || []);
        modulePermissions.forEach(p => {
            if (targetState) {
                currentPermissions.add(p);
            } else {
                currentPermissions.delete(p);
            }
        });
        setSettings(prev => prev ? {
            ...prev,
            permissionsByRole: {
                ...prev.permissionsByRole,
                [selectedRoleForPermissions]: Array.from(currentPermissions)
            }
        } : null);
    };
    
    // Agrupación estructurada de permisos por Módulo de Negocio
    const permissionGroups = useMemo(() => {
        const groups: Record<string, Permission[]> = {};
        for (const module of permissionModulesOrder) {
            groups[module] = [];
        }
        for (const perm of allPermissions) {
            const def = permissionDefinitions[perm];
            const mod = def?.module || 'Administración y Configuración';
            if (!groups[mod]) groups[mod] = [];
            groups[mod].push(perm);
        }
        return Object.fromEntries(Object.entries(groups).filter(([_, list]) => list.length > 0));
    }, []);

    const getModuleIcon = (module: string) => {
        switch (module) {
            case 'Punto de Venta (TPV)': return <Calculator className="h-4 w-4 text-orange-600" />;
            case 'Caja Centralizada y Cobranza': return <Banknote className="h-4 w-4 text-emerald-600" />;
            case 'Inventario, Bodegas y Traslados': return <Warehouse className="h-4 w-4 text-blue-600" />;
            case 'Entregas, Rutas y Despachos': return <Truck className="h-4 w-4 text-indigo-600" />;
            case 'Facturación y FEL': return <FileText className="h-4 w-4 text-violet-600" />;
            case 'Clientes y Créditos': return <UsersIcon className="h-4 w-4 text-cyan-600" />;
            case 'Ventas, Pedidos y Presupuestos': return <ClipboardList className="h-4 w-4 text-amber-600" />;
            case 'Compras y Proveedores': return <ShoppingBag className="h-4 w-4 text-teal-600" />;
            case 'Taller y Servicios': return <Wrench className="h-4 w-4 text-rose-500" />;
            case 'Dashboard y Analítica': return <LayoutGrid className="h-4 w-4 text-sky-500" />;
            default: return <SettingsIcon className="h-4 w-4 text-slate-500" />;
        }
    };

    const handleSaveSettings = async () => {
        if (settings) {
            await saveSettings(settings);
            if (typeof window !== 'undefined') {
                window.dispatchEvent(new Event('permissions-updated'));
            }
            toast({
                title: "Configuración Guardada",
                description: "La matriz de roles y permisos ha sido actualizada exitosamente.",
            });
        }
    };

    const userRoles: UserRole[] = [
        'Admin', 'Gerente General', 'Gerente de Ventas', 'Gerente de Compras', 'Gerente de Almacen', 'Jefe de Bodega',
        'Vendedor', 'Bodeguero', 'Digitador de Compras', 'Cajero', 'Contable', 'Rutero'
    ];

    const currentRolePermissions = settings?.permissionsByRole[selectedRoleForPermissions] || [];

    return (
        <div className="space-y-6">
            <Card>
                <CardHeader>
                    <div className="flex justify-between items-start">
                        <div>
                            <CardTitle>Gestión de Usuarios</CardTitle>
                            <CardDescription>Crea, visualiza y gestiona los usuarios del sistema y sus roles asignados.</CardDescription>
                        </div>
                        <Button onClick={handleAddNewUser}>
                            <PlusCircle className="mr-2 h-4 w-4" />
                            Añadir Usuario
                        </Button>
                    </div>
                </CardHeader>
                <CardContent>
                    <div className="overflow-x-auto w-full">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Nombre</TableHead>
                                    <TableHead>Email</TableHead>
                                    <TableHead>Sucursal</TableHead>
                                    <TableHead>Rol</TableHead>
                                    <TableHead className="text-right">Acciones</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {loading ? (
                                    Array.from({ length: 4 }).map((_, i) => (
                                        <TableRow key={i}>
                                            <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                                            <TableCell><Skeleton className="h-4 w-48" /></TableCell>
                                            <TableCell><Skeleton className="h-4 w-28" /></TableCell>
                                            <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                                            <TableCell className="text-right"><div className="flex justify-end gap-2"><Skeleton className="h-8 w-8" /><Skeleton className="h-8 w-8" /></div></TableCell>
                                        </TableRow>
                                    ))
                                ) : users.map(user => (
                                    <TableRow key={user.id}>
                                        <TableCell className="font-medium">{user.name}</TableCell>
                                        <TableCell>{user.email}</TableCell>
                                        <TableCell><span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary/10 text-primary">{user.branchName || 'Casa Matriz'}</span></TableCell>
                                        <TableCell><span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-muted text-foreground">{user.role}</span></TableCell>
                                        <TableCell className="text-right space-x-1">
                                            <Button variant="ghost" size="icon" onClick={() => handleEditUser(user)}>
                                                <Pencil className="h-4 w-4" />
                                            </Button>
                                            <AlertDialog>
                                                <AlertDialogTrigger asChild>
                                                    <Button variant="ghost" size="icon"><Trash2 className="h-4 w-4 text-destructive" /></Button>
                                                </AlertDialogTrigger>
                                                <AlertDialogContent>
                                                    <AlertDialogHeader>
                                                        <AlertDialogTitle>¿Estás seguro de eliminar a {user.name}?</AlertDialogTitle>
                                                        <AlertDialogDescription>
                                                            Esta acción no se puede deshacer y eliminará permanentemente al usuario del sistema.
                                                        </AlertDialogDescription>
                                                    </AlertDialogHeader>
                                                    <AlertDialogFooter>
                                                        <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                                        <AlertDialogAction onClick={() => handleDeleteUser(user.id)}>Sí, Eliminar</AlertDialogAction>
                                                    </AlertDialogFooter>
                                                </AlertDialogContent>
                                            </AlertDialog>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </div>
                </CardContent>
            </Card>

            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>{editingUser?.id ? 'Editar Usuario' : 'Añadir Nuevo Usuario'}</DialogTitle>
                        <DialogDescription>
                           Completa los datos y asigna un rol al usuario.
                        </DialogDescription>
                    </DialogHeader>
                    {editingUser && (
                        <div className="grid gap-4 py-4">
                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="name" className="text-right">Nombre</Label>
                                <Input id="name" value={editingUser.name || ''} onChange={e => setEditingUser(prev => ({...prev, name: e.target.value}))} className="col-span-3"/>
                            </div>
                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="email" className="text-right">Email</Label>
                                <Input id="email" type="email" value={editingUser.email || ''} onChange={e => setEditingUser(prev => ({...prev, email: e.target.value}))} className="col-span-3"/>
                            </div>
                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="role" className="text-right">Rol</Label>
                                <Select value={editingUser.role} onValueChange={value => setEditingUser(prev => ({...prev, role: value as UserRole}))}>
                                    <SelectTrigger id="role" className="col-span-3">
                                        <SelectValue placeholder="Seleccionar rol..." />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {userRoles.map(role => (
                                            <SelectItem key={role} value={role}>{role}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>
                    )}
                    <DialogFooter>
                        <Button variant="secondary" onClick={() => setIsDialogOpen(false)}>Cancelar</Button>
                        <Button onClick={handleSaveUser}>Guardar</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Matriz de Roles y Permisos Granular */}
            <Card>
                <CardHeader>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div>
                            <CardTitle className="flex items-center gap-2">
                                <ShieldCheck className="h-6 w-6 text-primary"/>
                                Matriz de Permisos por Rol
                            </CardTitle>
                            <CardDescription>
                                Configura con precisión los permisos de cada rol para el Punto de Venta, Caja Centralizada, Inventario, Rutas y Administración.
                            </CardDescription>
                        </div>
                        <div className="flex items-center gap-2">
                            <Label htmlFor="role-select" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground whitespace-nowrap">
                                Rol Activo:
                            </Label>
                            <Select value={selectedRoleForPermissions} onValueChange={(value: UserRole) => setSelectedRoleForPermissions(value)}>
                                <SelectTrigger id="role-select" className="w-[220px] font-medium border-primary/30">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {userRoles.map(role => (
                                        <SelectItem key={role} value={role} className="font-medium">
                                            {role}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>
                </CardHeader>

                <CardContent className="space-y-4">
                    {isImmutableAdminRole && (
                        <div className="p-3.5 bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-lg flex items-start gap-3 text-sm text-blue-800 dark:text-blue-200">
                            <ShieldCheck className="h-5 w-5 text-blue-600 mt-0.5 shrink-0" />
                            <div>
                                <span className="font-semibold">Rol Maestro del Sistema:</span> Los roles <strong>Admin</strong> y <strong>Gerente General</strong> disponen de todos los permisos de forma automática e irrestricta por directiva de seguridad.
                            </div>
                        </div>
                    )}

                    {settings && (
                        <div className="space-y-3 pt-2">
                            {Object.entries(permissionGroups).map(([groupName, permissions]) => {
                                const activeCount = permissions.filter(p => currentRolePermissions.includes(p)).length;
                                const isAllActive = activeCount === permissions.length;

                                return (
                                    <Collapsible key={groupName} defaultOpen className="border rounded-lg bg-card overflow-hidden shadow-sm">
                                        <div className="flex items-center justify-between px-4 py-3 bg-muted/40 hover:bg-muted/60 transition-colors border-b">
                                            <CollapsibleTrigger className="flex items-center gap-2.5 flex-1 text-left">
                                                {getModuleIcon(groupName)}
                                                <span className="font-semibold text-sm sm:text-base text-foreground">
                                                    {groupName}
                                                </span>
                                                <Badge variant={activeCount > 0 ? "secondary" : "outline"} className="text-xs ml-2 font-normal">
                                                    {activeCount} / {permissions.length} activos
                                                </Badge>
                                            </CollapsibleTrigger>

                                            {!isImmutableAdminRole && (
                                                <div className="flex items-center gap-1.5 shrink-0 pl-2">
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="sm"
                                                        className="h-7 text-xs px-2 text-muted-foreground hover:text-foreground"
                                                        onClick={() => handleToggleAllInModule(permissions, !isAllActive)}
                                                    >
                                                        {isAllActive ? (
                                                            <>
                                                                <Square className="h-3.5 w-3.5 mr-1" /> Desmarcar
                                                            </>
                                                        ) : (
                                                            <>
                                                                <CheckSquare className="h-3.5 w-3.5 mr-1" /> Marcar todos
                                                            </>
                                                        )}
                                                    </Button>
                                                </div>
                                            )}
                                        </div>

                                        <CollapsibleContent className="p-4 grid grid-cols-1 md:grid-cols-2 gap-3.5 bg-background">
                                            {permissions.map(permission => {
                                                const meta = permissionDefinitions[permission];
                                                const isChecked = currentRolePermissions.includes(permission);

                                                return (
                                                    <div 
                                                        key={permission} 
                                                        className={cn(
                                                            "flex items-start space-x-3 p-3 rounded-lg border transition-all",
                                                            isChecked ? "bg-primary/5 border-primary/30" : "bg-card border-border hover:border-muted-foreground/30",
                                                            isImmutableAdminRole && "opacity-90"
                                                        )}
                                                    >
                                                        <Checkbox 
                                                            id={`${selectedRoleForPermissions}-${permission}`} 
                                                            checked={isChecked}
                                                            disabled={isImmutableAdminRole}
                                                            onCheckedChange={(checked) => handlePermissionChange(permission, !!checked)}
                                                            className="mt-0.5"
                                                        />
                                                        <div className="space-y-1 leading-none select-none flex-1">
                                                            <label 
                                                                htmlFor={`${selectedRoleForPermissions}-${permission}`} 
                                                                className={cn(
                                                                    "text-sm font-semibold cursor-pointer block",
                                                                    isChecked ? "text-foreground" : "text-muted-foreground"
                                                                )}
                                                            >
                                                                {meta?.label || permission.replace(/-/g, ' ')}
                                                            </label>
                                                            {meta?.description && (
                                                                <p className="text-xs text-muted-foreground leading-relaxed">
                                                                    {meta.description}
                                                                </p>
                                                            )}
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </CollapsibleContent>
                                    </Collapsible>
                                );
                            })}
                        </div>
                    )}
                </CardContent>

                <CardFooter className="border-t px-6 py-4 flex justify-between items-center bg-muted/20">
                    <div className="text-xs text-muted-foreground">
                        Total de permisos activos para <strong>{selectedRoleForPermissions}</strong>: {currentRolePermissions.length} de {allPermissions.length}
                    </div>
                    <Button onClick={handleSaveSettings} disabled={isImmutableAdminRole}>
                        Guardar Cambios de Permisos
                    </Button>
                </CardFooter>
            </Card>
        </div>
    );
}
