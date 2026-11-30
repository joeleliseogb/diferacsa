'use client';

import {
  AlertTriangle,
  CheckCircle2,
  DatabaseBackup,
  Download,
  HardDrive,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Upload,
  UploadCloud,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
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
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { usePermissions } from '@/hooks/use-permissions';
import { useToast } from '@/hooks/use-toast';

interface BackupStatusResponse {
  dbPath: string;
  dbSizeBytes: number;
  walSizeBytes: number;
  shmSizeBytes: number;
  totalSizeBytes: number;
  journalMode: string;
  integrityCheck: string;
  counts: {
    companies: number;
    branches: number;
    warehouses: number;
    users: number;
    products: number;
    customers: number;
    suppliers: number;
    invoices: number;
    purchases: number;
    auditLogs: number;
  };
  backupsCount: number;
  checkedAt: string;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function DatabaseBackupPanel() {
  const { toast } = useToast();
  const { hasPermission } = usePermissions();
  const canExport = hasPermission('exportar-backup-bd');
  const canRestore = hasPermission('restaurar-backup-bd');

  const [status, setStatus] = useState<BackupStatusResponse | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [statusError, setStatusError] = useState('');

  const [exporting, setExporting] = useState(false);
  const [lastExportInfo, setLastExportInfo] = useState<{
    filename: string;
    compressedSize: number;
    rawSize: number;
    sha256: string;
  } | null>(null);

  const [restoreFile, setRestoreFile] = useState<File | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [restoreMessage, setRestoreMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const fetchStatus = useCallback(async () => {
    setLoadingStatus(true);
    setStatusError('');
    try {
      const res = await fetch('/api/admin/backup/status', { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatusError(
          data.error || 'Inicia sesión con rol Administrador para consultar el estado de la BD.',
        );
        setStatus(null);
        return;
      }
      setStatus(data as BackupStatusResponse);
    } catch {
      setStatusError('No se pudo conectar con el servidor para verificar la base de datos.');
    } finally {
      setLoadingStatus(false);
    }
  }, []);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  const handleDownloadHotBackup = async () => {
    setExporting(true);
    try {
      const res = await fetch('/api/admin/backup/download', { cache: 'no-store' });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'No se pudo generar el respaldo SQLite.');
      }

      const sha256 = res.headers.get('X-Backup-Sha256') || 'N/A';
      const rawBytes = Number(res.headers.get('X-Backup-Raw-Bytes') || 0);
      const disposition = res.headers.get('Content-Disposition') || '';
      const match = /filename="([^"]+)"/.exec(disposition);
      const filename =
        match?.[1] || `diferacsa_backup_${new Date().toISOString().split('T')[0]}.db.gz`;

      const blob = await res.blob();
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(objectUrl);

      setLastExportInfo({
        filename,
        compressedSize: blob.size,
        rawSize: rawBytes,
        sha256,
      });

      toast({
        title: 'Respaldo SQLite completado',
        description: `${filename} descargado con integridad verificada y WAL consolidado.`,
      });
    } catch (error) {
      toast({
        title: 'Error al exportar respaldo',
        description: error instanceof Error ? error.message : 'Fallo inesperado.',
        variant: 'destructive',
      });
    } finally {
      setExporting(false);
    }
  };

  const handleRestoreDatabase = async () => {
    if (!restoreFile) return;
    setRestoring(true);
    setRestoreMessage(null);
    try {
      const formData = new FormData();
      formData.append('file', restoreFile);

      const res = await fetch('/api/admin/backup/restore', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'No se pudo restaurar la base de datos.');
      }

      setRestoreMessage({
        type: 'success',
        text: `Base de datos restaurada (${formatBytes(data.restoredSizeBytes)}). Copia automática de emergencia guardada en: ${data.safetyBackupPath}.`,
      });
      setRestoreFile(null);
      toast({
        title: 'Restauración completada',
        description: 'Recarga la página para operar sobre los datos restaurados.',
      });
      await fetchStatus();
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Error al restaurar el respaldo.';
      setRestoreMessage({ type: 'error', text: msg });
      toast({
        title: 'Error en restauración',
        description: msg,
        variant: 'destructive',
      });
    } finally {
      setRestoring(false);
    }
  };

  return (
    <Card className="border-primary/25">
      <CardHeader>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <DatabaseBackup className="h-5 w-5 text-primary" />
              Respaldo y Restauración Real SQLite (WAL Consolidado)
            </CardTitle>
            <CardDescription>
              Exporta en caliente el 100% de la organización (
              <code className="text-xs">VACUUM INTO</code> fusionando el WAL, verificado con{' '}
              <code className="text-xs">PRAGMA integrity_check</code> y comprimido en{' '}
              <code className="text-xs">.db.gz</code>). Listo para llevar a producción.
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={fetchStatus}
            disabled={loadingStatus}
          >
            <RefreshCw className={`h-4 w-4 mr-1.5 ${loadingStatus ? 'animate-spin' : ''}`} />
            Actualizar Estado
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        {statusError && (
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>Acceso restringido o error de lectura</AlertTitle>
            <AlertDescription>{statusError}</AlertDescription>
          </Alert>
        )}

        {status && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="rounded-xl border p-3 bg-muted/20">
                <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                  <HardDrive className="h-3.5 w-3.5" /> Base Principal + WAL
                </span>
                <p className="text-base font-bold font-mono mt-1">
                  {formatBytes(status.totalSizeBytes)}
                </p>
                <span className="text-[10px] text-muted-foreground">
                  DB: {formatBytes(status.dbSizeBytes)} · WAL: {formatBytes(status.walSizeBytes)}
                </span>
              </div>

              <div className="rounded-xl border p-3 bg-muted/20">
                <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" /> Integridad SQLite
                </span>
                <div className="mt-1 flex items-center gap-1.5">
                  <Badge variant={status.integrityCheck === 'ok' ? 'default' : 'destructive'}>
                    {status.integrityCheck.toUpperCase()}
                  </Badge>
                  <Badge variant="outline" className="uppercase text-[10px]">
                    {status.journalMode}
                  </Badge>
                </div>
                <span className="text-[10px] text-muted-foreground block mt-1 truncate">
                  {status.dbPath}
                </span>
              </div>

              <div className="rounded-xl border p-3 bg-muted/20">
                <span className="text-[11px] text-muted-foreground">Catálogo y Terceros</span>
                <p className="text-sm font-semibold mt-1">
                  {status.counts.products.toLocaleString()} productos ·{' '}
                  {status.counts.customers.toLocaleString()} clientes
                </p>
                <span className="text-[10px] text-muted-foreground">
                  {status.counts.suppliers} proveedores · {status.counts.branches} sucursales ·{' '}
                  {status.counts.warehouses} bodegas
                </span>
              </div>

              <div className="rounded-xl border p-3 bg-muted/20">
                <span className="text-[11px] text-muted-foreground">Operación y Seguridad</span>
                <p className="text-sm font-semibold mt-1">
                  {status.counts.invoices.toLocaleString()} facturas · {status.counts.users}{' '}
                  usuarios
                </p>
                <span className="text-[10px] text-muted-foreground">
                  {status.counts.purchases.toLocaleString()} compras · {status.counts.auditLogs}{' '}
                  logs de auditoría
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Exportar Backup Real */}
        <div className="p-4 border rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-card">
          <div className="space-y-1">
            <h3 className="font-semibold flex items-center gap-2 text-sm">
              <Download className="h-4 w-4 text-primary" />
              Exportar Respaldo Completo de la Organización (.db.gz)
            </h3>
            <p className="text-xs text-muted-foreground">
              Incluye absolutamente todas las tablas (sucursales, bodegas, inventario, clientes,
              facturas, compras, usuarios, roles y auditoría) fusionadas desde WAL sin apagar el
              sistema.
            </p>
          </div>
          <Button
            type="button"
            disabled={!canExport || exporting}
            onClick={handleDownloadHotBackup}
            className="shrink-0"
          >
            {exporting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Consolidando WAL...
              </>
            ) : (
              <>
                <Download className="mr-2 h-4 w-4" />
                Descargar Backup (.db.gz)
              </>
            )}
          </Button>
        </div>

        {lastExportInfo && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-xl border border-emerald-300/60 bg-emerald-50 dark:bg-emerald-950/30 p-3.5 text-xs space-y-1"
          >
            <div className="font-semibold text-emerald-800 dark:text-emerald-200 flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4" />
              Respaldo verificado descargado: {lastExportInfo.filename}
            </div>
            <p className="text-muted-foreground">
              Tamaño comprimido: <strong>{formatBytes(lastExportInfo.compressedSize)}</strong> (BD
              consolidada sin comprimir: {formatBytes(lastExportInfo.rawSize)})
            </p>
            <p className="font-mono text-[11px] break-all text-muted-foreground">
              SHA-256: {lastExportInfo.sha256}
            </p>
          </div>
        )}

        {/* Restaurar Backup Real (Solo Admin) */}
        <div className="p-4 border rounded-xl space-y-4 bg-card">
          <h3 className="font-semibold flex items-center gap-2 text-sm">
            <Upload className="h-4 w-4 text-destructive" />
            Restaurar Base de Datos Completa (.db o .db.gz) — Solo Admin
          </h3>

          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>Operación crítica controlada</AlertTitle>
            <AlertDescription>
              El servidor valida el archivo con <code>PRAGMA integrity_check</code> y guarda una
              copia automática de emergencia en <code>backups/</code> antes de reemplazar la base de
              datos activa.
            </AlertDescription>
          </Alert>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <Button asChild variant="outline" className="flex-grow" disabled={!canRestore}>
              <label htmlFor="sqlite-restore-file" className="cursor-pointer">
                <UploadCloud className="mr-2 h-4 w-4" />
                {restoreFile ? restoreFile.name : 'Seleccionar respaldo (.db o .db.gz)'}
                <input
                  id="sqlite-restore-file"
                  type="file"
                  accept=".db,.gz,.db.gz"
                  className="sr-only"
                  disabled={!canRestore || restoring}
                  onChange={(e) => {
                    const selected = e.target.files?.[0] || null;
                    setRestoreFile(selected);
                    setRestoreMessage(null);
                  }}
                />
              </label>
            </Button>

            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  type="button"
                  variant="destructive"
                  disabled={!canRestore || !restoreFile || restoring}
                >
                  {restoring ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Restaurando...
                    </>
                  ) : (
                    'Restaurar Base de Datos'
                  )}
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>
                    ¿Confirmas restaurar la base de datos completa?
                  </AlertDialogTitle>
                  <AlertDialogDescription>
                    Se validará la integridad del archivo <strong>{restoreFile?.name}</strong>, se
                    guardará automáticamente una copia de seguridad de los datos actuales en{' '}
                    <code>backups/</code> y luego se reemplazará la base de datos operativa.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                  <AlertDialogAction onClick={handleRestoreDatabase}>
                    Sí, validar y restaurar ahora
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>

          {restoreMessage && (
            <div
              role="status"
              aria-live="polite"
              className={`rounded-lg border p-3 text-xs font-medium ${
                restoreMessage.type === 'success'
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-200'
                  : 'border-destructive/40 bg-destructive/10 text-destructive'
              }`}
            >
              {restoreMessage.text}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
