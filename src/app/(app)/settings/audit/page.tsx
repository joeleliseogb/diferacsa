'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/context/auth-context';
import { getAuditLogs, type AuditLogEntry, type AuditLogFilters } from '@/lib/audit-service';
import { getUsers, type User } from '@/lib/user-service';
import { 
  ShieldCheck, 
  ShieldAlert, 
  AlertTriangle, 
  Info, 
  Search, 
  Filter, 
  RefreshCw, 
  User as UserIcon, 
  Store, 
  Monitor, 
  FileText, 
  Layers, 
  Code2, 
  Clock, 
  Lock,
  Download
} from 'lucide-react';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';

export default function AuditLogsPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { user } = useAuth();
  const isAdmin = user?.role === 'Admin' || user?.role === 'Gerente General';

  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalCount, setTotalCount] = useState(0);

  // Filtros
  const [selectedBranch, setSelectedBranch] = useState<string>('all');
  const [selectedUser, setSelectedUser] = useState<string>('all');
  const [selectedModule, setSelectedModule] = useState<string>('all');
  const [selectedSeverity, setSelectedSeverity] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');

  // Modal de Detalles
  const [selectedLogForDetails, setSelectedLogForDetails] = useState<AuditLogEntry | null>(null);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);

  const fetchLogs = async () => {
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const filters: AuditLogFilters = {
      branchId: selectedBranch !== 'all' ? selectedBranch : undefined,
      userId: selectedUser !== 'all' ? selectedUser : undefined,
      module: selectedModule !== 'all' ? selectedModule : undefined,
      severity: selectedSeverity !== 'all' ? selectedSeverity : undefined,
      search: searchTerm.trim() !== '' ? searchTerm : undefined,
      limit: 100,
    };

    const res = await getAuditLogs(filters);
    setLogs(res.items);
    setTotalCount(res.total);
    setLoading(false);
  };

  useEffect(() => {
    async function init() {
      if (!isAdmin) {
        setLoading(false);
        return;
      }
      const uList = await getUsers();
      setUsers(uList);
      await fetchLogs();
    }
    init();
  }, [isAdmin]);

  const handleApplyFilters = () => {
    fetchLogs();
  };

  const handleResetFilters = () => {
    setSelectedBranch('all');
    setSelectedUser('all');
    setSelectedModule('all');
    setSelectedSeverity('all');
    setSearchTerm('');
    setTimeout(() => {
      getAuditLogs({ limit: 100 }).then(res => {
        setLogs(res.items);
        setTotalCount(res.total);
      });
    }, 50);
  };

  const handleViewDetails = (entry: AuditLogEntry) => {
    setSelectedLogForDetails(entry);
    setIsDetailsOpen(true);
  };

  // KPIs calculados
  const kpis = useMemo(() => {
    const total = logs.length;
    const warnings = logs.filter(l => l.severity === 'WARNING').length;
    const criticals = logs.filter(l => l.severity === 'CRITICAL' || l.severity === 'SECURITY').length;
    const supervisorOverrides = logs.filter(l => Boolean(l.authorizedBy)).length;
    return { total, warnings, criticals, supervisorOverrides };
  }, [logs]);

  const getSeverityBadge = (severity: string) => {
    switch (severity) {
      case 'CRITICAL':
        return (
          <Badge className="bg-destructive hover:bg-destructive/90 text-destructive-foreground gap-1 text-[11px]">
            <ShieldAlert className="h-3 w-3" /> Crítico
          </Badge>
        );
      case 'SECURITY':
        return (
          <Badge className="bg-purple-600 hover:bg-purple-700 text-white gap-1 text-[11px]">
            <Lock className="h-3 w-3" /> Seguridad
          </Badge>
        );
      case 'WARNING':
        return (
          <Badge className="bg-amber-500 hover:bg-amber-600 text-white gap-1 text-[11px]">
            <AlertTriangle className="h-3 w-3" /> Advertencia
          </Badge>
        );
      case 'INFO':
      default:
        return (
          <Badge variant="outline" className="text-slate-600 dark:text-slate-300 border-slate-300 gap-1 text-[11px]">
            <Info className="h-3 w-3" /> Informativo
          </Badge>
        );
    }
  };

  if (!isAdmin) {
    return (
      <div className="py-12 flex justify-center">
        <Card className="max-w-md w-full border-red-200 dark:border-red-900/50 bg-red-50/50 dark:bg-red-950/20 text-center p-6 space-y-4 shadow-md">
          <div className="mx-auto w-12 h-12 rounded-full bg-red-100 dark:bg-red-900/50 flex items-center justify-center text-red-600 dark:text-red-300">
            <Lock className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-lg font-bold text-red-950 dark:text-red-200">Acceso Exclusivo para Administradores</h2>
            <p className="text-xs text-red-700 dark:text-red-300 leading-relaxed">
              La Bitácora Centralizada de Auditoría (Audit Trail) contiene registros forenses confidenciales y está reservada estrictamente para el rol de <strong>Administrador</strong> o <strong>Gerente General</strong>.
            </p>
          </div>
          <Button variant="outline" className="border-red-300 text-red-800 dark:text-red-200 hover:bg-red-100 dark:hover:bg-red-900/40 text-xs" onClick={() => router.push('/dashboard')}>
            Volver al Dashboard
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Encabezado Principal */}
      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <CardTitle className="flex items-center gap-2 text-xl">
                <ShieldCheck className="h-6 w-6 text-primary" />
                Bitácora Centralizada de Auditoría de Operaciones (Audit Trail)
              </CardTitle>
              <CardDescription className="mt-1 text-xs sm:text-sm">
                Registro cronológico e inmutable de todas las acciones operativas, ventas aparcadas, excepciones de mostrador, cobros en caja, autorizaciones con supervisor y eventos de seguridad.
              </CardDescription>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Button variant="outline" size="sm" onClick={fetchLogs} disabled={loading} className="gap-1.5 text-xs">
                <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
                Actualizar Bitácora
              </Button>
            </div>
          </div>
        </CardHeader>

        {/* Tarjetas de Resumen KPI */}
        <CardContent className="space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 rounded-xl border bg-muted/20 space-y-1">
              <span className="text-[11px] font-medium text-muted-foreground uppercase block">Eventos Mostrados</span>
              <div className="text-2xl font-bold font-mono text-foreground">{kpis.total}</div>
              <span className="text-[10px] text-muted-foreground">de {totalCount} eventos históricos</span>
            </div>
            <div className="p-3 rounded-xl border bg-amber-50/50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800 space-y-1">
              <span className="text-[11px] font-medium text-amber-700 dark:text-amber-300 uppercase block">Advertencias</span>
              <div className="text-2xl font-bold font-mono text-amber-700 dark:text-amber-300">{kpis.warnings}</div>
              <span className="text-[10px] text-muted-foreground">Sobreventas y sobregiros</span>
            </div>
            <div className="p-3 rounded-xl border bg-red-50/50 dark:bg-red-950/20 border-red-200 dark:border-red-800 space-y-1">
              <span className="text-[11px] font-medium text-destructive uppercase block">Alertas Críticas</span>
              <div className="text-2xl font-bold font-mono text-destructive">{kpis.criticals}</div>
              <span className="text-[10px] text-muted-foreground">Anulaciones y seguridad</span>
            </div>
            <div className="p-3 rounded-xl border bg-indigo-50/50 dark:bg-indigo-950/20 border-indigo-200 dark:border-indigo-800 space-y-1">
              <span className="text-[11px] font-medium text-indigo-700 dark:text-indigo-300 uppercase block">Autorizaciones Supervisor</span>
              <div className="text-2xl font-bold font-mono text-indigo-700 dark:text-indigo-300">{kpis.supervisorOverrides}</div>
              <span className="text-[10px] text-muted-foreground">Excepciones con PIN</span>
            </div>
          </div>

          {/* Barra de Filtros */}
          <div className="p-4 rounded-xl border bg-card space-y-3 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-foreground flex items-center gap-1.5 uppercase tracking-wider">
                <Filter className="h-3.5 w-3.5 text-primary" />
                Filtros de Búsqueda y Auditoría
              </span>
              <Button variant="ghost" size="sm" onClick={handleResetFilters} className="h-7 text-xs text-muted-foreground hover:text-foreground">
                Limpiar Filtros
              </Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3">
              {/* Sucursal */}
              <div className="space-y-1">
                <Label className="text-[11px] font-semibold">Sucursal</Label>
                <Select value={selectedBranch} onValueChange={setSelectedBranch}>
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue placeholder="Todas las sucursales" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todas las Sedes</SelectItem>
                    <SelectItem value="branch-matriz">Casa Matriz (Tacaná)</SelectItem>
                    <SelectItem value="branch-sucursal-2">Sucursal 2 (Sujchay)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Usuario */}
              <div className="space-y-1">
                <Label className="text-[11px] font-semibold">Usuario Responsable</Label>
                <Select value={selectedUser} onValueChange={setSelectedUser}>
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue placeholder="Todos los usuarios" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos los Usuarios</SelectItem>
                    {users.map(u => (
                      <SelectItem key={u.id} value={u.id} className="text-xs">
                        {u.name} ({u.role})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Módulo */}
              <div className="space-y-1">
                <Label className="text-[11px] font-semibold">Módulo del Sistema</Label>
                <Select value={selectedModule} onValueChange={setSelectedModule}>
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue placeholder="Todos los módulos" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos los Módulos</SelectItem>
                    <SelectItem value="TPV">Punto de Venta (TPV)</SelectItem>
                    <SelectItem value="Caja">Caja y Cobranza</SelectItem>
                    <SelectItem value="Facturación">Facturación & FEL</SelectItem>
                    <SelectItem value="Inventario">Inventario & Bodegas</SelectItem>
                    <SelectItem value="Crédito">Créditos y Cartera</SelectItem>
                    <SelectItem value="Configuración">Configuración</SelectItem>
                    <SelectItem value="Seguridad">Seguridad & Accesos</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Criticidad */}
              <div className="space-y-1">
                <Label className="text-[11px] font-semibold">Nivel de Criticidad</Label>
                <Select value={selectedSeverity} onValueChange={setSelectedSeverity}>
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue placeholder="Todas" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todas las Criticidades</SelectItem>
                    <SelectItem value="INFO">Informativo</SelectItem>
                    <SelectItem value="WARNING">Advertencia</SelectItem>
                    <SelectItem value="CRITICAL">Crítico</SelectItem>
                    <SelectItem value="SECURITY">Seguridad</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Búsqueda por texto */}
              <div className="space-y-1">
                <Label className="text-[11px] font-semibold">Búsqueda Rápida</Label>
                <div className="flex items-center gap-1.5">
                  <Input
                    placeholder="Doc, usuario, acción..."
                    value={searchTerm}
                    onChange={e => setSearchTerm(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleApplyFilters()}
                    className="h-8 text-xs"
                  />
                  <Button size="sm" onClick={handleApplyFilters} className="h-8 px-2.5">
                    <Search className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </div>
          </div>

          {/* Tabla de Registros de Auditoría */}
          <div className="overflow-x-auto rounded-xl border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[140px]">Fecha / Hora</TableHead>
                  <TableHead>Usuario y Rol</TableHead>
                  <TableHead>Terminal / Sede</TableHead>
                  <TableHead>Módulo & Acción</TableHead>
                  <TableHead>Criticidad</TableHead>
                  <TableHead className="min-w-[280px]">Descripción de la Operación</TableHead>
                  <TableHead>Supervisor</TableHead>
                  <TableHead className="text-right">Detalle</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  Array.from({ length: 6 }).map((_, i) => (
                    <TableRow key={i}>
                      <TableCell><Skeleton className="h-4 w-28" /></TableCell>
                      <TableCell><Skeleton className="h-4 w-36" /></TableCell>
                      <TableCell><Skeleton className="h-4 w-28" /></TableCell>
                      <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                      <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                      <TableCell><Skeleton className="h-4 w-64" /></TableCell>
                      <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                      <TableCell className="text-right"><Skeleton className="h-7 w-14 ml-auto" /></TableCell>
                    </TableRow>
                  ))
                ) : logs.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8 text-muted-foreground text-xs">
                      No se encontraron registros de auditoría para los filtros seleccionados.
                    </TableCell>
                  </TableRow>
                ) : (
                  logs.map(log => (
                    <TableRow key={log.id} className="hover:bg-muted/40 transition-colors">
                      {/* Fecha y Hora */}
                      <TableCell className="font-mono text-xs whitespace-nowrap">
                        <div className="font-semibold text-foreground">
                          {format(new Date(log.timestamp), 'dd/MM/yyyy')}
                        </div>
                        <div className="text-[10px] text-muted-foreground flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {format(new Date(log.timestamp), 'HH:mm:ss')}
                        </div>
                      </TableCell>

                      {/* Usuario */}
                      <TableCell>
                        <div className="font-semibold text-xs text-foreground flex items-center gap-1.5">
                          <UserIcon className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                          <span>{log.userName}</span>
                        </div>
                        <span className="text-[10px] text-muted-foreground font-mono">
                          {log.userRole}
                        </span>
                      </TableCell>

                      {/* Terminal y Sede */}
                      <TableCell>
                        <div className="text-xs font-medium text-foreground flex items-center gap-1">
                          <Monitor className="h-3 w-3 text-primary shrink-0" />
                          <span>{log.terminalName || 'Terminal Web'}</span>
                        </div>
                        <div className="text-[10px] text-muted-foreground flex items-center gap-1 mt-0.5">
                          <Store className="h-3 w-3 shrink-0" />
                          <span>{log.branchName || 'Casa Matriz'}</span>
                        </div>
                      </TableCell>

                      {/* Módulo y Acción */}
                      <TableCell>
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-muted border text-foreground">
                          {log.module}
                        </span>
                        <div className="font-mono text-[10px] text-muted-foreground mt-0.5 truncate max-w-[140px]" title={log.action}>
                          {log.action}
                        </div>
                      </TableCell>

                      {/* Criticidad */}
                      <TableCell>
                        {getSeverityBadge(log.severity)}
                      </TableCell>

                      {/* Descripción */}
                      <TableCell>
                        <p className="text-xs text-foreground leading-snug">
                          {log.description}
                        </p>
                      </TableCell>

                      {/* Supervisor */}
                      <TableCell>
                        {log.authorizedBy ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-indigo-700 bg-indigo-50 dark:bg-indigo-950/40 dark:text-indigo-300 px-2 py-0.5 rounded border border-indigo-200">
                            <ShieldCheck className="h-3 w-3" />
                            {log.authorizedBy.split(' ')[0]}
                          </span>
                        ) : (
                          <span className="text-[10px] text-muted-foreground">&mdash;</span>
                        )}
                      </TableCell>

                      {/* Acciones */}
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 text-[11px] gap-1 hover:border hover:border-primary"
                          onClick={() => handleViewDetails(log)}
                        >
                          <Code2 className="h-3 w-3" /> Ver
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
        <CardFooter className="border-t px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-muted/20 text-xs text-muted-foreground">
          <div>
            Mostrando <strong>{logs.length}</strong> operaciones registradas en SQLite y sincronizadas.
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[11px]">Control inmutable de auditoría para Diferacsa ERP & TPV.</span>
          </div>
        </CardFooter>
      </Card>

      {/* Modal de Detalle de Metadatos de Auditoría */}
      <Dialog open={isDetailsOpen} onOpenChange={setIsDetailsOpen}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-primary" />
              Detalle Técnico de Operación de Auditoría
            </DialogTitle>
            <DialogDescription>
              Información forense y metadatos del evento registrado en el sistema.
            </DialogDescription>
          </DialogHeader>

          {selectedLogForDetails && (
            <div className="space-y-4 py-2 text-xs">
              <div className="grid grid-cols-2 gap-3 p-3 rounded-lg border bg-muted/20">
                <div>
                  <span className="text-muted-foreground block text-[10px] uppercase">ID del Evento:</span>
                  <span className="font-mono font-bold">{selectedLogForDetails.id}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block text-[10px] uppercase">Fecha y Hora Exacta:</span>
                  <span className="font-mono">{format(new Date(selectedLogForDetails.timestamp), 'dd/MM/yyyy HH:mm:ss')}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block text-[10px] uppercase">Usuario:</span>
                  <span className="font-semibold">{selectedLogForDetails.userName} ({selectedLogForDetails.userRole})</span>
                </div>
                <div>
                  <span className="text-muted-foreground block text-[10px] uppercase">Terminal & Dispositivo:</span>
                  <span className="font-mono">{selectedLogForDetails.terminalName || 'Web'} ({selectedLogForDetails.deviceId || 'N/A'})</span>
                </div>
                <div>
                  <span className="text-muted-foreground block text-[10px] uppercase">Módulo / Acción:</span>
                  <span className="font-semibold">{selectedLogForDetails.module} &bull; {selectedLogForDetails.action}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block text-[10px] uppercase">Nivel de Criticidad:</span>
                  <span>{getSeverityBadge(selectedLogForDetails.severity)}</span>
                </div>
              </div>

              <div>
                <span className="font-semibold text-foreground block mb-1">Descripción del Evento:</span>
                <p className="p-2.5 rounded-lg border bg-card text-foreground leading-relaxed">
                  {selectedLogForDetails.description}
                </p>
              </div>

              {selectedLogForDetails.authorizedBy && (
                <div className="p-2.5 rounded-lg border border-indigo-200 bg-indigo-50/50 dark:bg-indigo-950/30">
                  <span className="font-semibold text-indigo-900 dark:text-indigo-200 block text-[11px]">
                    Autorización de Supervisor Requerida y Otorgada:
                  </span>
                  <span className="font-mono font-bold text-indigo-700 dark:text-indigo-300">
                    {selectedLogForDetails.authorizedBy}
                  </span>
                </div>
              )}

              {/* Visor Forense de Cambios y Modificaciones (Diff) */}
              {(() => {
                try {
                  if (!selectedLogForDetails.metadata) return null;
                  const meta = JSON.parse(selectedLogForDetails.metadata);
                  if (!meta.diff && !meta.reason) return null;
                  return (
                    <div className="space-y-2 p-3 rounded-lg border border-amber-300/70 bg-amber-50/60 dark:bg-amber-950/20">
                      <span className="font-semibold text-amber-950 dark:text-amber-200 block text-xs flex items-center gap-1.5">
                        <FileText className="h-4 w-4 text-amber-600" />
                        Auditoría Forense de Cambios (Comparativa Antes / Después)
                      </span>
                      {meta.reason && (
                        <div className="p-2 rounded bg-amber-100/60 dark:bg-amber-900/40 text-[11px] text-amber-950 dark:text-amber-100">
                          <strong>Motivo Justificado del Cambio:</strong> {meta.reason}
                        </div>
                      )}
                      {Array.isArray(meta.diff) && meta.diff.length > 0 && (
                        <div className="rounded border overflow-hidden mt-2 bg-card">
                          <table className="w-full text-[11px]">
                            <thead className="bg-muted font-semibold text-muted-foreground">
                              <tr>
                                <th className="p-2 text-left">Campo Modificado</th>
                                <th className="p-2 text-left text-red-600 dark:text-red-400">Estado Anterior</th>
                                <th className="p-2 text-left text-emerald-600 dark:text-emerald-400">Estado Nuevo</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                              {meta.diff.map((d: any, idx: number) => (
                                <tr key={idx} className="hover:bg-muted/30">
                                  <td className="p-2 font-medium">{d.label || d.field}</td>
                                  <td className="p-2 line-through text-red-700 dark:text-red-300 font-mono bg-red-50/40 dark:bg-red-950/20">{String(d.before)}</td>
                                  <td className="p-2 text-emerald-700 dark:text-emerald-300 font-semibold font-mono bg-emerald-50/40 dark:bg-emerald-950/20">{String(d.after)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  );
                } catch {
                  return null;
                }
              })()}

              <div>
                <span className="font-semibold text-foreground block mb-1 flex items-center gap-1.5">
                  <Code2 className="h-3.5 w-3.5 text-primary" />
                  Metadatos / Carga de Datos (Payload JSON):
                </span>
                <pre className="p-3 rounded-lg border bg-slate-950 text-emerald-400 font-mono text-[11px] overflow-auto max-h-48 whitespace-pre-wrap">
                  {selectedLogForDetails.metadata 
                    ? JSON.stringify(JSON.parse(selectedLogForDetails.metadata), null, 2)
                    : '// Sin metadatos adicionales'}
                </pre>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="secondary" onClick={() => setIsDetailsOpen(false)}>
              Cerrar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
