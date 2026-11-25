'use client';

import { useState, useEffect, useRef } from 'react';
import {
  Cloud,
  CloudOff,
  RefreshCw,
  Download,
  Upload,
  CheckCircle2,
  AlertCircle,
  HardDrive,
  Clock,
  Radio,
  FileJson,
  Layers,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

interface SyncStatus {
  localBranch: string;
  pendingCount: number;
  syncedCount: number;
  failedCount: number;
  lastSyncAt: string | null;
  lastReceivedAt: string | null;
  isOnline: boolean;
}

export function SyncStatusIndicator() {
  const [status, setStatus] = useState<SyncStatus | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isBrowserOnline, setIsBrowserOnline] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const fetchStatus = async () => {
    try {
      const res = await fetch('/api/sync/status');
      if (res.ok) {
        const data = await res.json();
        setStatus(data);
      }
    } catch {
      // Offline fallback
    }
  };

  useEffect(() => {
    setIsBrowserOnline(typeof navigator !== 'undefined' ? navigator.onLine : true);

    const handleOnline = () => {
      setIsBrowserOnline(true);
      fetchStatus();
    };
    const handleOffline = () => {
      setIsBrowserOnline(false);
      fetchStatus();
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    fetchStatus();
    const interval = setInterval(fetchStatus, 30000); // Actualiza cada 30 segundos

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      clearInterval(interval);
    };
  }, []);

  const handleManualSync = async () => {
    setIsSyncing(true);
    try {
      // Simular / ejecutar intercambio con la otra sucursal o central
      const res = await fetch('/api/sync/exchange', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          originBranch: status?.localBranch || 'MATRIZ',
          events: [], // En una conexión directa a otra URL se enviarían eventos
        }),
      });

      if (res.ok) {
        const data = await res.json();
        toast({
          title: 'Sincronización Completada',
          description: `Se procesaron ${data.received.processed} eventos recibidos.`,
        });
        await fetchStatus();
      } else {
        throw new Error('Respuesta no satisfactoria del servidor');
      }
    } catch (err: any) {
      toast({
        title: 'Modo Diferido Activo',
        description: 'No se pudo contactar a la otra sucursal. Los movimientos siguen guardados en cola de forma segura.',
        variant: 'default',
      });
    } finally {
      setIsSyncing(false);
    }
  };

  const handleExportPackage = () => {
    window.open('/api/sync/export', '_blank');
    toast({
      title: 'Paquete de Sincronización Generado',
      description: 'El archivo JSON con los cambios diferidos se ha descargado para respaldo o traslado USB.',
    });
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const pkg = JSON.parse(text);

      const res = await fetch('/api/sync/export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(pkg),
      });

      if (res.ok) {
        const result = await res.json();
        toast({
          title: 'Paquete Offline Aplicado',
          description: `Se importaron ${result.processed} eventos desde ${result.originBranch}.`,
        });
        await fetchStatus();
        setDialogOpen(false);
      } else {
        throw new Error('El archivo no contiene un paquete de sincronización válido');
      }
    } catch (err: any) {
      toast({
        title: 'Error al Importar Paquete',
        description: err.message || 'Verifica que sea un archivo .json generado por Diferacsa.',
        variant: 'destructive',
      });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const pendingCount = status?.pendingCount || 0;
  const isOnline = isBrowserOnline && (status?.isOnline ?? true);

  return (
    <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          className={cn(
            "flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium transition-all border",
            isSyncing && "bg-sky-500/10 border-sky-400 text-sky-600 dark:text-sky-400 animate-pulse",
            !isSyncing && !isOnline && "bg-amber-500/10 border-amber-500/40 text-amber-600 dark:text-amber-400",
            !isSyncing && isOnline && pendingCount > 0 && "bg-amber-500/10 border-amber-500/40 text-amber-600 dark:text-amber-400",
            !isSyncing && isOnline && pendingCount === 0 && "bg-emerald-500/10 border-emerald-500/40 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20"
          )}
          title="Estado de sincronización diferida multisede"
        >
          {isSyncing ? (
            <>
              <RefreshCw className="h-3 w-3 animate-spin text-sky-500" />
              <span className="hidden sm:inline">Sincronizando...</span>
            </>
          ) : !isOnline ? (
            <>
              <CloudOff className="h-3 w-3 text-amber-500" />
              <span>Offline ({pendingCount})</span>
            </>
          ) : pendingCount > 0 ? (
            <>
              <Cloud className="h-3 w-3 text-amber-500" />
              <span>Diferido ({pendingCount})</span>
            </>
          ) : (
            <>
              <Radio className="h-2.5 w-2.5 text-emerald-500 animate-pulse" />
              <span className="hidden sm:inline">Sincronizado</span>
            </>
          )}
        </button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Layers className="h-5 w-5 text-primary" />
            Sincronización Diferida Multisede
          </DialogTitle>
          <DialogDescription className="text-xs">
            Arquitectura Store-and-Forward: Todas las ventas y cambios se guardan localmente y se replican de forma asíncrona entre sucursales.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Tarjeta de Estado Actual */}
          <div className="p-3.5 rounded-xl border bg-muted/30 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground flex items-center gap-1.5">
                <HardDrive className="h-3.5 w-3.5 text-primary" />
                Sucursal Local:
              </span>
              <Badge variant="outline" className="font-mono font-bold">
                {status?.localBranch || 'MATRIZ (Tacaná)'}
              </Badge>
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground flex items-center gap-1.5">
                <Radio className="h-3.5 w-3.5 text-primary" />
                Conexión de Red:
              </span>
              <span className={cn("font-medium flex items-center gap-1", isOnline ? "text-emerald-600" : "text-amber-600")}>
                {isOnline ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertCircle className="h-3.5 w-3.5" />}
                {isOnline ? 'En línea' : 'Operando en Modo Offline'}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-1 border-t text-center">
              <div className="p-2 rounded-lg bg-background border">
                <p className="text-[10px] text-muted-foreground uppercase font-semibold">En Cola</p>
                <p className="text-lg font-bold text-amber-600">{pendingCount}</p>
              </div>
              <div className="p-2 rounded-lg bg-background border">
                <p className="text-[10px] text-muted-foreground uppercase font-semibold">Sincronizados</p>
                <p className="text-lg font-bold text-emerald-600">{status?.syncedCount || 0}</p>
              </div>
              <div className="p-2 rounded-lg bg-background border">
                <p className="text-[10px] text-muted-foreground uppercase font-semibold">Fallidos</p>
                <p className="text-lg font-bold text-muted-foreground">{status?.failedCount || 0}</p>
              </div>
            </div>

            {status?.lastSyncAt && (
              <p className="text-[11px] text-muted-foreground text-center flex items-center justify-center gap-1 pt-1">
                <Clock className="h-3 w-3" />
                Última sincronización: {new Date(status.lastSyncAt).toLocaleString()}
              </p>
            )}
          </div>

          {/* Acciones de Sincronización */}
          <div className="space-y-2">
            <Button
              type="button"
              className="w-full gap-2 text-xs h-9 font-semibold"
              onClick={handleManualSync}
              disabled={isSyncing}
            >
              <RefreshCw className={cn("h-3.5 w-3.5", isSyncing && "animate-spin")} />
              {isSyncing ? 'Sincronizando con Sucursales...' : 'Sincronizar Ahora (Red / Internet)'}
            </Button>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-1.5 text-xs h-8"
                onClick={handleExportPackage}
                title="Generar archivo .json con los cambios para trasladar vía USB"
              >
                <Download className="h-3.5 w-3.5 text-primary" />
                Exportar USB
              </Button>

              <input
                ref={fileInputRef}
                type="file"
                accept=".json"
                className="hidden"
                onChange={handleImportFile}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-1.5 text-xs h-8"
                onClick={() => fileInputRef.current?.click()}
                title="Cargar archivo .json recibido desde otra sucursal"
              >
                <Upload className="h-3.5 w-3.5 text-primary" />
                Importar USB
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
