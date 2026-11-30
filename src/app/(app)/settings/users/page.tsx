'use client';

import { useState, useEffect, useMemo } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { getUsers, saveUser, deleteUser, type User, type UserRole } from '@/lib/user-service';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { PlusCircle, Pencil, Trash2, ShieldCheck, ShieldAlert, Calculator, Banknote, Warehouse, Truck, FileText, Users as UsersIcon, ClipboardList, ShoppingBag, Wrench, LayoutGrid, Settings as SettingsIcon, CheckSquare, Square, HandCoins, ArrowRightLeft, Percent, Scale, Coins, UserCheck, DollarSign } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { getSettings, saveSettings, calculateGuatemalaLaborBenefits, calculateSplitCommission, type Settings, type SharedSaleRule } from '@/lib/servicios';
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

    // Estado para el Simulador Interactivo de Ventas Compartidas y Prestaciones
    const [simSaleAmount, setSimSaleAmount] = useState<number>(5000);
    const [simOriginatorId, setSimOriginatorId] = useState<string>('usr-11'); // Karina Ingrid (Vendedor)
    const [simCloserId, setSimCloserId] = useState<string>('usr-8'); // Melvin René (Caja / Facturación)
    const [simEstimatedMonthlySales, setSimEstimatedMonthlySales] = useState<number>(50000);
    const [simSharedRuleOverride, setSimSharedRuleOverride] = useState<SharedSaleRule | ''>('');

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
        setEditingUser({ 
            name: '', 
            email: '', 
            role: 'Vendedor',
            branchId: 'branch-matriz',
            branchName: 'Casa Matriz',
            pin: '1234',
            baseSalary: 3650.00,
            bonusIncentive: 250.00,
            commissionRate: settings?.commissionSettings?.defaultCommissionRate ?? 1.5,
            commissionType: 'sales_total',
            hiringDate: new Date().toISOString().split('T')[0],
        });
        setIsDialogOpen(true);
    };

    const handleEditUser = (user: User) => {
        setEditingUser({ 
            ...user,
            baseSalary: user.baseSalary ?? 3650.00,
            bonusIncentive: user.bonusIncentive ?? 250.00,
            commissionRate: user.commissionRate ?? (settings?.commissionSettings?.defaultCommissionRate ?? 1.5),
            commissionType: user.commissionType || 'sales_total',
            hiringDate: user.hiringDate || '2024-01-01',
        });
        setIsDialogOpen(true);
    };

    const handleDeleteUser = async (userId: string) => {
        await deleteUser(userId);
        toast({ title: 'Usuario Eliminado', description: 'El usuario ha sido eliminado correctamente.' });
        loadData();
    };

    const handleSaveUser = async () => {
        if (!editingUser || !editingUser.name || !editingUser.email || !editingUser.role) {
            toast({ title: "Datos incompletos", description: "Por favor, completa los campos requeridos.", variant: "destructive" });
            return;
        }

        const selectedBranch = settings?.branches?.find(b => b.id.toString() === editingUser.branchId || b.name === editingUser.branchName);
        const branchId = editingUser.branchId || (selectedBranch ? (selectedBranch.id === 2 ? 'branch-sucursal-2' : 'branch-matriz') : 'branch-matriz');
        const branchName = selectedBranch ? selectedBranch.name : (branchId === 'branch-sucursal-2' ? 'Sucursal 2 (Sujchay)' : 'Casa Matriz');

        const userToSave: User = {
            id: editingUser.id || Date.now().toString(),
            name: editingUser.name,
            email: editingUser.email,
            role: editingUser.role as UserRole,
            branchId,
            branchName,
            pin: editingUser.pin || '1234',
            password: editingUser.password || 'admin',
            baseSalary: editingUser.baseSalary !== undefined && Number(editingUser.baseSalary) >= 0 ? Number(editingUser.baseSalary) : 3650.00,
            bonusIncentive: editingUser.bonusIncentive !== undefined && Number(editingUser.bonusIncentive) >= 0 ? Number(editingUser.bonusIncentive) : 250.00,
            commissionRate: editingUser.commissionRate !== undefined && Number(editingUser.commissionRate) >= 0 ? Number(editingUser.commissionRate) : 1.5,
            commissionType: (editingUser.commissionType as any) || 'sales_total',
            hiringDate: editingUser.hiringDate || new Date().toISOString().split('T')[0],
        };

        await saveUser(userToSave);
        toast({ title: 'Usuario y Compensación Guardados', description: 'Los datos, salario y políticas de comisión del usuario han sido actualizados.' });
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
            {/* Tabla de Usuarios, Salarios y Políticas de Comisión */}
            <Card>
                <CardHeader>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div>
                            <CardTitle className="flex items-center gap-2">
                                <UsersIcon className="h-5 w-5 text-primary" />
                                Gestión de Usuarios, Vendedores y Compensaciones
                            </CardTitle>
                            <CardDescription>
                                Administra los empleados, sucursales asignadas, salario base ordinario, bono de ley (Q250.00 D.78-89) y tasas de comisión de ventas.
                            </CardDescription>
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
                                    <TableHead>Empleado y Sucursal</TableHead>
                                    <TableHead>Rol Asignado</TableHead>
                                    <TableHead>Sueldo Base (Q)</TableHead>
                                    <TableHead>Bono D.78-89</TableHead>
                                    <TableHead>% Comisión</TableHead>
                                    <TableHead>IGSS Laboral (4.83%)</TableHead>
                                    <TableHead>Sueldo Líquido Base</TableHead>
                                    <TableHead className="text-right">Acciones</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {loading ? (
                                    Array.from({ length: 4 }).map((_, i) => (
                                        <TableRow key={i}>
                                            <TableCell><Skeleton className="h-4 w-36" /></TableCell>
                                            <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                                            <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                                            <TableCell><Skeleton className="h-4 w-16" /></TableCell>
                                            <TableCell><Skeleton className="h-4 w-14" /></TableCell>
                                            <TableCell><Skeleton className="h-4 w-16" /></TableCell>
                                            <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                                            <TableCell className="text-right"><Skeleton className="h-8 w-16 ml-auto" /></TableCell>
                                        </TableRow>
                                    ))
                                ) : users.map(user => {
                                    const base = user.baseSalary ?? 3650.00;
                                    const bono = user.bonusIncentive ?? 250.00;
                                    const commRate = user.commissionRate ?? (settings?.commissionSettings?.defaultCommissionRate ?? 1.5);
                                    const igssLab = Number((base * 0.0483).toFixed(2));
                                    const liquidBase = Number((base + bono - igssLab).toFixed(2));

                                    return (
                                        <TableRow key={user.id}>
                                            <TableCell>
                                                <div className="font-semibold text-foreground">{user.name}</div>
                                                <div className="text-xs text-muted-foreground flex items-center gap-1.5 mt-0.5">
                                                    <span>{user.email}</span>
                                                    <span>&bull;</span>
                                                    <span className="text-primary font-medium">{user.branchName || 'Casa Matriz'}</span>
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-muted text-foreground border">
                                                    {user.role}
                                                </span>
                                            </TableCell>
                                            <TableCell className="font-mono text-sm font-semibold">
                                                Q{base.toLocaleString('es-GT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                            </TableCell>
                                            <TableCell className="font-mono text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
                                                +Q{bono.toFixed(2)}
                                            </TableCell>
                                            <TableCell>
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-mono font-bold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200">
                                                    {commRate}%
                                                </span>
                                            </TableCell>
                                            <TableCell className="font-mono text-xs text-destructive">
                                                -Q{igssLab.toFixed(2)}
                                            </TableCell>
                                            <TableCell className="font-mono text-sm font-bold text-foreground">
                                                Q{liquidBase.toLocaleString('es-GT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                            </TableCell>
                                            <TableCell className="text-right space-x-1">
                                                <Button variant="ghost" size="icon" onClick={() => handleEditUser(user)} title="Editar usuario y compensación">
                                                    <Pencil className="h-4 w-4" />
                                                </Button>
                                                <AlertDialog>
                                                    <AlertDialogTrigger asChild>
                                                        <Button variant="ghost" size="icon" title="Eliminar usuario">
                                                            <Trash2 className="h-4 w-4 text-destructive" />
                                                        </Button>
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
                                    );
                                })}
                            </TableBody>
                        </Table>
                    </div>
                </CardContent>
            </Card>

            {/* Diálogo Completo para Edición de Usuario, Salario y Comisiones */}
            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <UserCheck className="h-5 w-5 text-primary" />
                            {editingUser?.id ? 'Editar Perfil y Compensación de Usuario' : 'Añadir Nuevo Usuario al Sistema'}
                        </DialogTitle>
                        <DialogDescription>
                           Configura los accesos, la sucursal física, el salario base ordinario y el esquema de comisiones de ventas de Guatemala.
                        </DialogDescription>
                    </DialogHeader>

                    {editingUser && (
                        <div className="space-y-5 py-2">
                            {/* Sección 1: Datos de Acceso y Sucursal */}
                            <div className="p-4 rounded-xl border bg-muted/20 space-y-4">
                                <span className="text-xs font-bold uppercase text-foreground tracking-wider block">
                                    1. Identidad y Acceso al Sistema
                                </span>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div className="space-y-1.5">
                                        <Label htmlFor="name" className="text-xs font-semibold">Nombre Completo</Label>
                                        <Input id="name" value={editingUser.name || ''} onChange={e => setEditingUser(prev => ({...prev, name: e.target.value}))} placeholder="Ej. Carlos Martínez" />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label htmlFor="email" className="text-xs font-semibold">Correo Electrónico</Label>
                                        <Input id="email" type="email" value={editingUser.email || ''} onChange={e => setEditingUser(prev => ({...prev, email: e.target.value}))} placeholder="carlos@diferacsa.com" />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label htmlFor="role" className="text-xs font-semibold">Rol en el Sistema</Label>
                                        <Select value={editingUser.role} onValueChange={value => setEditingUser(prev => ({...prev, role: value as UserRole}))}>
                                            <SelectTrigger id="role" className="text-xs">
                                                <SelectValue placeholder="Seleccionar rol..." />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {userRoles.map(role => (
                                                    <SelectItem key={role} value={role}>{role}</SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label htmlFor="branch" className="text-xs font-semibold">Sucursal de Operación</Label>
                                        <Select 
                                            value={editingUser.branchId || 'branch-matriz'} 
                                            onValueChange={value => {
                                                const bName = value === 'branch-sucursal-2' ? 'Sucursal 2 (Sujchay)' : 'Casa Matriz';
                                                setEditingUser(prev => ({...prev, branchId: value, branchName: bName}));
                                            }}
                                        >
                                            <SelectTrigger id="branch" className="text-xs">
                                                <SelectValue placeholder="Seleccionar sucursal..." />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="branch-matriz">Casa Matriz - Ferretería González (Tacaná)</SelectItem>
                                                <SelectItem value="branch-sucursal-2">Sucursal 2 (Sujchay)</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label htmlFor="pin" className="text-xs font-semibold">PIN de Desbloqueo Rápido TPV</Label>
                                        <Input id="pin" value={editingUser.pin || '1234'} onChange={e => setEditingUser(prev => ({...prev, pin: e.target.value}))} className="font-mono text-center tracking-widest text-sm" maxLength={6} />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label htmlFor="hiringDate" className="text-xs font-semibold">Fecha de Contratación</Label>
                                        <Input id="hiringDate" type="date" value={editingUser.hiringDate ? editingUser.hiringDate.split('T')[0] : '2024-01-01'} onChange={e => setEditingUser(prev => ({...prev, hiringDate: e.target.value}))} className="text-xs" />
                                    </div>
                                </div>
                            </div>

                            {/* Sección 2: Compensación, Salario y Comisiones */}
                            <div className="p-4 rounded-xl border bg-amber-500/5 space-y-4">
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-bold uppercase text-foreground tracking-wider flex items-center gap-1.5">
                                        <HandCoins className="h-4 w-4 text-amber-600" />
                                        2. Salario, Bono y Esquema de Comisiones
                                    </span>
                                    <Badge variant="outline" className="text-[10px] bg-amber-100/50 text-amber-800 border-amber-300 dark:bg-amber-950/40 dark:text-amber-300">
                                        Leyes Laborales de Guatemala
                                    </Badge>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                    <div className="space-y-1.5">
                                        <Label htmlFor="baseSalary" className="text-xs font-semibold">Sueldo Ordinario Mensual (Q)</Label>
                                        <Input 
                                            id="baseSalary" 
                                            type="number" 
                                            step="50" 
                                            min="0"
                                            value={editingUser.baseSalary ?? 3650.00} 
                                            onChange={e => setEditingUser(prev => ({...prev, baseSalary: parseFloat(e.target.value) || 0}))} 
                                            className="font-mono text-sm"
                                        />
                                        <p className="text-[10px] text-muted-foreground">Sueldo fijo afecto al cálculo de IGSS y prestaciones.</p>
                                    </div>

                                    <div className="space-y-1.5">
                                        <Label htmlFor="bonusIncentive" className="text-xs font-semibold">Bono Incentivo D.78-89 (Q)</Label>
                                        <Input 
                                            id="bonusIncentive" 
                                            type="number" 
                                            step="10" 
                                            min="0"
                                            value={editingUser.bonusIncentive ?? 250.00} 
                                            onChange={e => setEditingUser(prev => ({...prev, bonusIncentive: parseFloat(e.target.value) || 0}))} 
                                            className="font-mono text-sm"
                                        />
                                        <p className="text-[10px] text-muted-foreground">Mínimo legal de Q250.00 (exento de IGSS).</p>
                                    </div>

                                    <div className="space-y-1.5">
                                        <Label htmlFor="commissionRate" className="text-xs font-semibold">% Comisión de Ventas</Label>
                                        <Input 
                                            id="commissionRate" 
                                            type="number" 
                                            step="0.1" 
                                            min="0" 
                                            max="30"
                                            value={editingUser.commissionRate ?? 1.5} 
                                            onChange={e => setEditingUser(prev => ({...prev, commissionRate: parseFloat(e.target.value) || 0}))} 
                                            className="font-mono text-sm"
                                        />
                                        <p className="text-[10px] text-muted-foreground">Tasa individual para este vendedor (ej. 1.5%).</p>
                                    </div>
                                </div>

                                <div className="space-y-1.5 pt-1">
                                    <Label className="text-xs font-semibold">Base para Liquidar la Comisión</Label>
                                    <Select 
                                        value={editingUser.commissionType || 'sales_total'} 
                                        onValueChange={val => setEditingUser(prev => ({...prev, commissionType: val as any}))}
                                    >
                                        <SelectTrigger className="text-xs">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="sales_total">Sobre Venta Total Facturada (sin IVA)</SelectItem>
                                            <SelectItem value="gross_margin">Sobre Margen Bruto de Utilidad (Ganancia real)</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>

                            {/* Sección 3: Resumen Rápido de Liquidación */}
                            {(() => {
                                const base = editingUser.baseSalary ?? 3650.00;
                                const labBreakdown = calculateGuatemalaLaborBenefits(base, 0, settings?.commissionSettings);
                                return (
                                    <div className="p-3.5 rounded-xl border bg-muted/30 space-y-2">
                                        <span className="text-[11px] font-bold text-muted-foreground uppercase block">
                                            Previsualización de Nómina Base (Sin Comisiones Adicionales)
                                        </span>
                                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                                            <div>
                                                <span className="text-muted-foreground block text-[10px]">Salario Afecto:</span>
                                                <span className="font-mono font-semibold">Q{labBreakdown.subjectSalary.toFixed(2)}</span>
                                            </div>
                                            <div>
                                                <span className="text-destructive block text-[10px]">IGSS Laboral (4.83%):</span>
                                                <span className="font-mono font-semibold text-destructive">-Q{labBreakdown.igssLabor.toFixed(2)}</span>
                                            </div>
                                            <div>
                                                <span className="text-emerald-600 block text-[10px]">Sueldo Líquido:</span>
                                                <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">Q{labBreakdown.netSalary.toFixed(2)}</span>
                                            </div>
                                            <div>
                                                <span className="text-amber-600 block text-[10px]">Costo Patronal Mes:</span>
                                                <span className="font-mono font-semibold text-foreground">Q{labBreakdown.totalEmployerCost.toFixed(2)}</span>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })()}
                        </div>
                    )}

                    <DialogFooter>
                        <Button variant="secondary" onClick={() => setIsDialogOpen(false)}>Cancelar</Button>
                        <Button onClick={handleSaveUser}>Guardar Usuario y Compensación</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Simulador Interactivo de Ventas Compartidas y Prestaciones Laborales */}
            {(() => {
                const originatorUser = users.find(u => u.id === simOriginatorId) || users.find(u => u.role === 'Vendedor') || users[0];
                const closerUser = users.find(u => u.id === simCloserId) || users.find(u => u.role === 'Cajero' || u.role === 'Admin') || users[1];
                const activeRule = (simSharedRuleOverride || settings?.commissionSettings?.sharedSaleRule || 'split_70_30') as SharedSaleRule;
                const isSamePerson = originatorUser?.id === closerUser?.id;
                const originatorCommRate = originatorUser?.commissionRate ?? (settings?.commissionSettings?.defaultCommissionRate ?? 1.5);

                const splitResult = calculateSplitCommission(simSaleAmount, originatorCommRate, activeRule, isSamePerson);

                // Proyección mensual del vendedor originador
                const monthlyCommEarned = Number((simEstimatedMonthlySales * (originatorCommRate / 100) * (splitResult.originatorRate / 100)).toFixed(2));
                const benefits = calculateGuatemalaLaborBenefits(
                    originatorUser?.baseSalary ?? 3650.00,
                    monthlyCommEarned,
                    settings?.commissionSettings
                );

                return (
                    <Card className="border-2 border-primary/20 shadow-md bg-gradient-to-br from-card via-card to-primary/5">
                        <CardHeader>
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div>
                                    <CardTitle className="flex items-center gap-2 text-lg">
                                        <HandCoins className="h-5 w-5 text-amber-600" />
                                        Simulador Interactivo de Ventas Compartidas y Prestaciones (Guatemala)
                                    </CardTitle>
                                    <CardDescription>
                                        Comprueba en tiempo real cómo se reparte la comisión cuando un vendedor inicia la venta en mostrador y otro usuario la cobra en caja, y su impacto en la nómina legal.
                                    </CardDescription>
                                </div>
                                <Badge variant="outline" className="text-xs bg-primary/10 text-primary border-primary/30 shrink-0">
                                    Regla de Empresa: {activeRule === 'split_70_30' ? '70% Asesor / 30% Caja' : activeRule === 'originator_100' ? '100% Asesor' : activeRule === 'equal_50_50' ? '50% / 50% Equitativo' : '100% Caja'}
                                </Badge>
                            </div>
                        </CardHeader>
                        <CardContent className="space-y-6">
                            {/* Panel de Controles del Simulador */}
                            <div className="p-4 rounded-xl border bg-card space-y-4">
                                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                                    {/* Vendedor 1: Originador */}
                                    <div className="space-y-1.5">
                                        <Label className="text-xs font-semibold flex items-center gap-1.5">
                                            <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                                            1. Asesor Mostrador (Originador)
                                        </Label>
                                        <Select value={simOriginatorId} onValueChange={setSimOriginatorId}>
                                            <SelectTrigger className="text-xs h-9">
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {users.map(u => (
                                                    <SelectItem key={u.id} value={u.id} className="text-xs">
                                                        {u.name} ({u.role})
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                        <span className="text-[10px] text-muted-foreground block">
                                            Tasa de comisión: <strong>{originatorCommRate}%</strong>
                                        </span>
                                    </div>

                                    {/* Vendedor 2: Cerrador / Cajero */}
                                    <div className="space-y-1.5">
                                        <Label className="text-xs font-semibold flex items-center gap-1.5">
                                            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                                            2. Cajero / Cerrador (Cobro)
                                        </Label>
                                        <Select value={simCloserId} onValueChange={setSimCloserId}>
                                            <SelectTrigger className="text-xs h-9">
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {users.map(u => (
                                                    <SelectItem key={u.id} value={u.id} className="text-xs">
                                                        {u.name} ({u.role})
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                        <span className="text-[10px] text-muted-foreground block">
                                            {isSamePerson ? 'Mismo usuario que inició la venta' : `Rol: ${closerUser?.role}`}
                                        </span>
                                    </div>

                                    {/* Monto de la Venta */}
                                    <div className="space-y-1.5">
                                        <Label className="text-xs font-semibold">Monto de la Venta (Q)</Label>
                                        <Input
                                            type="number"
                                            step="100"
                                            min="1"
                                            value={simSaleAmount}
                                            onChange={e => setSimSaleAmount(parseFloat(e.target.value) || 0)}
                                            className="font-mono text-sm h-9"
                                        />
                                        <span className="text-[10px] text-muted-foreground block">
                                            Venta aparcada a facturar
                                        </span>
                                    </div>

                                    {/* Regla de Reparto */}
                                    <div className="space-y-1.5">
                                        <Label className="text-xs font-semibold">Regla de Reparto</Label>
                                        <Select 
                                            value={simSharedRuleOverride || settings?.commissionSettings?.sharedSaleRule || 'split_70_30'}
                                            onValueChange={(val) => setSimSharedRuleOverride(val as SharedSaleRule)}
                                        >
                                            <SelectTrigger className="text-xs h-9">
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="split_70_30">70% Asesor / 30% Cajero (Recomendado)</SelectItem>
                                                <SelectItem value="originator_100">100% Asesor (Cajero sueldo fijo)</SelectItem>
                                                <SelectItem value="equal_50_50">50% / 50% Equitativo</SelectItem>
                                                <SelectItem value="closer_100">100% al Cajero / Cerrador</SelectItem>
                                            </SelectContent>
                                        </Select>
                                        <span className="text-[10px] text-muted-foreground block">
                                            Simula otra regla de reparto
                                        </span>
                                    </div>
                                </div>
                            </div>

                            {/* Resultados en Tiempo Real: Tarjeta de Split + Tarjeta de Nómina */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                                {/* Resultado 1: Reparto de Comisión de la Venta */}
                                <div className="p-4 rounded-xl border bg-card space-y-4 shadow-sm">
                                    <div className="flex items-center justify-between">
                                        <span className="text-sm font-bold text-foreground flex items-center gap-2">
                                            <ArrowRightLeft className="h-4 w-4 text-primary" />
                                            Resultado del Reparto en la Venta
                                        </span>
                                        <Badge className="bg-amber-600 hover:bg-amber-700 text-white font-mono text-xs">
                                            Comisión Total: Q{splitResult.totalCommission.toFixed(2)}
                                        </Badge>
                                    </div>

                                    <div className="space-y-3">
                                        {/* Originador */}
                                        <div className="p-3 rounded-lg border bg-blue-50/50 dark:bg-blue-950/20 border-blue-200 dark:border-blue-800 space-y-1">
                                            <div className="flex items-center justify-between text-xs">
                                                <span className="font-semibold text-blue-900 dark:text-blue-200">
                                                    Asesor Originador: {originatorUser?.name}
                                                </span>
                                                <Badge variant="outline" className="font-mono text-blue-700 border-blue-300">
                                                    {splitResult.originatorRate}% de la comisión
                                                </Badge>
                                            </div>
                                            <div className="text-lg font-bold font-mono text-blue-700 dark:text-blue-300">
                                                Q{splitResult.originatorAmount.toFixed(2)}
                                            </div>
                                            <p className="text-[10px] text-muted-foreground">
                                                Remunera el tiempo de cotización, asesoría técnica y carga de productos en mostrador.
                                            </p>
                                        </div>

                                        {/* Cerrador */}
                                        <div className="p-3 rounded-lg border bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800 space-y-1">
                                            <div className="flex items-center justify-between text-xs">
                                                <span className="font-semibold text-emerald-900 dark:text-emerald-200">
                                                    Cajero / Cerrador: {closerUser?.name}
                                                </span>
                                                <Badge variant="outline" className="font-mono text-emerald-700 border-emerald-300">
                                                    {splitResult.closerRate}% de la comisión
                                                </Badge>
                                            </div>
                                            <div className="text-lg font-bold font-mono text-emerald-700 dark:text-emerald-300">
                                                Q{splitResult.closerAmount.toFixed(2)}
                                            </div>
                                            <p className="text-[10px] text-muted-foreground">
                                                {isSamePerson 
                                                    ? 'Venta cerrada por el mismo vendedor (100% de la comisión asignada).'
                                                    : 'Remunera la cobranza en caja, emisión de recibo o factura y cuadre financiero.'}
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                {/* Resultado 2: Proyección de Nómina y Prestaciones de Ley del Vendedor */}
                                <div className="p-4 rounded-xl border bg-card space-y-4 shadow-sm">
                                    <div className="flex items-center justify-between">
                                        <span className="text-sm font-bold text-foreground flex items-center gap-2">
                                            <Calculator className="h-4 w-4 text-emerald-600" />
                                            Nómina Mensual y Prestaciones (Guatemala)
                                        </span>
                                        <span className="text-xs text-muted-foreground">
                                            {originatorUser?.name?.split(' ')[0]}
                                        </span>
                                    </div>

                                    {/* Slider o Input de Ventas Mensuales Estimadas */}
                                    <div className="space-y-1">
                                        <div className="flex items-center justify-between text-xs">
                                            <Label className="text-xs text-muted-foreground">Ventas Mensuales Estimadas del Asesor:</Label>
                                            <span className="font-mono font-bold text-foreground">
                                                Q{simEstimatedMonthlySales.toLocaleString('es-GT', { minimumFractionDigits: 2 })}
                                            </span>
                                        </div>
                                        <Input
                                            type="number"
                                            step="5000"
                                            min="0"
                                            value={simEstimatedMonthlySales}
                                            onChange={e => setSimEstimatedMonthlySales(parseFloat(e.target.value) || 0)}
                                            className="font-mono text-xs h-8"
                                        />
                                    </div>

                                    {/* Desglose de Nómina del Trabajador */}
                                    <div className="space-y-2 text-xs border rounded-lg p-3 bg-muted/20">
                                        <div className="flex justify-between py-0.5">
                                            <span className="text-muted-foreground">Sueldo Base Ordinario:</span>
                                            <span className="font-mono font-semibold">Q{benefits.baseSalary.toFixed(2)}</span>
                                        </div>
                                        <div className="flex justify-between py-0.5">
                                            <span className="text-muted-foreground">Comisiones Ganadas ({originatorCommRate}%):</span>
                                            <span className="font-mono font-semibold text-emerald-600">+Q{benefits.commissions.toFixed(2)}</span>
                                        </div>
                                        <div className="flex justify-between py-0.5">
                                            <span className="text-muted-foreground">Bono Incentivo Ley (D. 78-89):</span>
                                            <span className="font-mono font-semibold text-emerald-600">+Q{benefits.bonusIncentive.toFixed(2)}</span>
                                        </div>
                                        <div className="flex justify-between py-0.5 text-destructive border-t pt-1">
                                            <span>Retención IGSS Laboral (4.83% sobre Q{benefits.subjectSalary.toFixed(2)}):</span>
                                            <span className="font-mono font-bold">-Q{benefits.igssLabor.toFixed(2)}</span>
                                        </div>
                                        <div className="flex justify-between py-1 border-t text-sm font-bold bg-emerald-50 dark:bg-emerald-950/40 px-2 rounded text-emerald-800 dark:text-emerald-200">
                                            <span>Sueldo Líquido a Pagar:</span>
                                            <span className="font-mono">Q{benefits.netSalary.toFixed(2)}</span>
                                        </div>
                                    </div>

                                    {/* Pasivo Laboral / Costo Patronal */}
                                    <div className="p-2.5 rounded-lg border bg-slate-50 dark:bg-slate-900/50 space-y-1.5 text-[11px]">
                                        <span className="font-bold text-foreground block">
                                            Carga Patronal y Provisiones de Ley (Costo Empresa):
                                        </span>
                                        <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-muted-foreground font-mono">
                                            <div>IGSS Patronal (12.67%): <strong className="text-foreground">Q{benefits.igssPatronal.toFixed(2)}</strong></div>
                                            <div>Bono 14 (8.33%): <strong className="text-foreground">Q{benefits.bono14Provision.toFixed(2)}</strong></div>
                                            <div>Aguinaldo (8.33%): <strong className="text-foreground">Q{benefits.aguinaldoProvision.toFixed(2)}</strong></div>
                                            <div>Indemnización (9.72%): <strong className="text-foreground">Q{benefits.indemnizacionProvision.toFixed(2)}</strong></div>
                                        </div>
                                        <div className="flex justify-between pt-1 border-t text-xs font-semibold text-foreground">
                                            <span>Costo Total Empresa por Empleado:</span>
                                            <span className="font-mono font-bold text-primary">Q{benefits.totalEmployerCost.toFixed(2)}</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                );
            })()}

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
