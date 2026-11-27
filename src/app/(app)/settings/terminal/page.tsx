'use client';

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import {
  Terminal,
  Monitor,
  Printer,
  Scale,
  User,
  Building,
  HardDrive,
  Check,
  Save,
  RotateCcw,
  SlidersHorizontal,
  Volume2,
  Scan,
  Laptop,
} from "lucide-react";
import type { PosTerminal, Branch } from "@/lib/settings-service";
import { getPosTerminals, getBranches } from "@/lib/servicios";
import { useAuth } from "@/context/auth-context";

export interface WorkstationSettings {
  workstationName: string;
  assignedTerminalId: string;
  assignedBranchId: string;
  assignedUserName: string;
  printerWidth: '58' | '80';
  receiptFormat: 'ticket_80mm' | 'standard_pdf';
  autoOpenCashDrawer: boolean;
  autoCutPaper: boolean;
  soundBeepOnScan: boolean;
  touchOptimizedUi: boolean;
  scalePort: string;
}

const DEFAULT_WORKSTATION_SETTINGS: WorkstationSettings = {
  workstationName: 'Caja Mostrador 1 - Puesto Principal',
  assignedTerminalId: '1',
  assignedBranchId: '1',
  assignedUserName: '',
  printerWidth: '80',
  receiptFormat: 'ticket_80mm',
  autoOpenCashDrawer: true,
  autoCutPaper: true,
  soundBeepOnScan: true,
  touchOptimizedUi: false,
  scalePort: 'COM1',
};

const STORAGE_KEY = 'simplygest:workstation_settings';

export default function WorkstationTerminalSettingsPage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const [terminals, setTerminals] = useState<PosTerminal[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [settings, setSettings] = useState<WorkstationSettings>(DEFAULT_WORKSTATION_SETTINGS);

  useEffect(() => {
    async function loadData() {
      try {
        const [terminalsData, branchesData] = await Promise.all([
          getPosTerminals(),
          getBranches(),
        ]);
        setTerminals(terminalsData);
        setBranches(branchesData);

        // Cargar ajustes locales de este ordenador
        if (typeof window !== 'undefined') {
          const saved = window.localStorage.getItem(STORAGE_KEY);
          if (saved) {
            try {
              const parsed = JSON.parse(saved);
              setSettings((prev) => ({ ...prev, ...parsed }));
            } catch {
              // fallback
            }
          } else if (terminalsData.length > 0) {
            setSettings((prev) => ({
              ...prev,
              assignedTerminalId: terminalsData[0].id.toString(),
              assignedBranchId: branchesData[0]?.id.toString() || '1',
              assignedUserName: user?.name || '',
            }));
          }
        }
      } catch (err) {
        console.error('Error cargando terminales o sucursales:', err);
      } finally {
        setIsLoading(false);
      }
    }
    loadData();
  }, [user]);

  const handleSave = () => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    }
    toast({
      title: "Ajustes de Estación Guardados",
      description: "Los parámetros de esta terminal y ordenador específico han sido actualizados con éxito.",
    });
  };

  const handleReset = () => {
    setSettings({
      ...DEFAULT_WORKSTATION_SETTINGS,
      assignedTerminalId: terminals[0]?.id.toString() || '1',
      assignedBranchId: branches[0]?.id.toString() || '1',
      assignedUserName: user?.name || '',
    });
    toast({
      title: "Valores restablecidos",
      description: "Se han restaurado los valores por defecto de la estación.",
    });
  };

  return (
    <div className="flex-1 space-y-6 p-4 sm:p-6 max-w-5xl mx-auto">
      {/* Encabezado */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
              <SlidersHorizontal className="h-6 w-6 text-primary" />
              Ajustes de Terminal y Estación
            </h1>
            <Badge variant="outline" className="text-xs bg-muted/60">
              Equipo Local
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            Parámetros exclusivos asignados a este ordenador, su usuario habitual y los periféricos de esta estación de trabajo.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleReset}>
            <RotateCcw className="mr-2 h-4 w-4" />
            Restablecer
          </Button>
          <Button size="sm" onClick={handleSave} className="bg-primary hover:bg-primary/90 text-primary-foreground">
            <Save className="mr-2 h-4 w-4" />
            Guardar Ajustes
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Tarjeta 1: Asignación de Terminal y Puesto */}
        <Card className="border border-border/80 shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Laptop className="h-4 w-4 text-primary" />
              Identificación y Asignación de Estación
            </CardTitle>
            <CardDescription className="text-xs">
              Define a qué terminal y sucursal física está vinculado este equipo en particular.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="workstationName" className="text-xs font-semibold">
                Nombre de esta Estación / Ordenador
              </Label>
              <Input
                id="workstationName"
                value={settings.workstationName}
                onChange={(e) => setSettings({ ...settings, workstationName: e.target.value })}
                placeholder="Ej. Caja Mostrador 1 (Dell OptiPlex)"
                className="h-9 text-sm"
              />
              <p className="text-[11px] text-muted-foreground">
                Nombre descriptivo para identificar qué ordenador realiza cada operación o movimiento.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Terminal TPV Asignada a este Equipo</Label>
              <Select
                value={settings.assignedTerminalId}
                onValueChange={(val) => setSettings({ ...settings, assignedTerminalId: val })}
              >
                <SelectTrigger className="h-9 text-sm">
                  <SelectValue placeholder="Selecciona una terminal..." />
                </SelectTrigger>
                <SelectContent>
                  {terminals.map((t) => (
                    <SelectItem key={t.id} value={t.id.toString()}>
                      {t.name} (Serie: {t.invoiceSeries})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-[11px] text-muted-foreground">
                Determina la serie de facturación y el correlativo utilizado automáticamente al vender desde aquí.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Sucursal Predeterminada para este Puesto</Label>
              <Select
                value={settings.assignedBranchId}
                onValueChange={(val) => setSettings({ ...settings, assignedBranchId: val })}
              >
                <SelectTrigger className="h-9 text-sm">
                  <SelectValue placeholder="Selecciona una sucursal..." />
                </SelectTrigger>
                <SelectContent>
                  {branches.map((b) => (
                    <SelectItem key={b.id} value={b.id.toString()}>
                      {b.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="assignedUser" className="text-xs font-semibold">
                Cajero / Usuario Habitual Asignado
              </Label>
              <Input
                id="assignedUser"
                value={settings.assignedUserName}
                onChange={(e) => setSettings({ ...settings, assignedUserName: e.target.value })}
                placeholder="Ej. Joel Eliseo (Cajero Titular)"
                className="h-9 text-sm"
              />
            </div>
          </CardContent>
        </Card>

        {/* Tarjeta 2: Periféricos y Hardware de este Puesto */}
        <Card className="border border-border/80 shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Printer className="h-4 w-4 text-primary" />
              Periféricos Locales de la Estación
            </CardTitle>
            <CardDescription className="text-xs">
              Hardware conectado físicamente a los puertos de este ordenador (impresora, escáner, báscula).
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Ancho de Impresora Térmica de Tickets</Label>
              <Select
                value={settings.printerWidth}
                onValueChange={(val: '58' | '80') => setSettings({ ...settings, printerWidth: val })}
              >
                <SelectTrigger className="h-9 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="80">Formato Estándar 80mm (Recomendado)</SelectItem>
                  <SelectItem value="58">Formato Compacto 58mm</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Formato Predeterminado de Recibo de Caja</Label>
              <Select
                value={settings.receiptFormat || 'ticket_80mm'}
                onValueChange={(val: 'ticket_80mm' | 'standard_pdf') => setSettings({ ...settings, receiptFormat: val })}
              >
                <SelectTrigger className="h-9 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ticket_80mm">Ticket Térmico (80mm - Rollo POS)</SelectItem>
                  <SelectItem value="standard_pdf">Comprobante Estándar (Carta / A4)</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-[11px] text-muted-foreground">
                Define el formato por defecto al emitir recibos de cobro desde este puesto.
              </p>
            </div>

            <div className="flex items-center justify-between py-1">
              <div className="space-y-0.5">
                <Label className="text-sm font-medium">Apertura Automática de Cajón Portamonedas</Label>
                <p className="text-xs text-muted-foreground">Envía el pulso RJ11 al cobrar una venta en efectivo.</p>
              </div>
              <Switch
                checked={settings.autoOpenCashDrawer}
                onCheckedChange={(val) => setSettings({ ...settings, autoOpenCashDrawer: val })}
              />
            </div>

            <div className="flex items-center justify-between py-1">
              <div className="space-y-0.5">
                <Label className="text-sm font-medium">Corte Automático de Papel</Label>
                <p className="text-xs text-muted-foreground">Envía comando de guillotina tras imprimir el recibo.</p>
              </div>
              <Switch
                checked={settings.autoCutPaper}
                onCheckedChange={(val) => setSettings({ ...settings, autoCutPaper: val })}
              />
            </div>

            <div className="space-y-1.5 pt-1">
              <Label htmlFor="scalePort" className="text-xs font-semibold flex items-center gap-1.5">
                <Scale className="h-3.5 w-3.5 text-muted-foreground" />
                Puerto Serial de Báscula Local
              </Label>
              <Input
                id="scalePort"
                value={settings.scalePort}
                onChange={(e) => setSettings({ ...settings, scalePort: e.target.value })}
                placeholder="COM1, COM3 o /dev/ttyUSB0"
                className="h-9 text-sm"
              />
            </div>
          </CardContent>
        </Card>

        {/* Tarjeta 3: Experiencia de Usuario y Comportamiento en este Ordenador */}
        <Card className="border border-border/80 shadow-sm md:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Monitor className="h-4 w-4 text-primary" />
              Preferencias de Interfaz de este Equipo
            </CardTitle>
            <CardDescription className="text-xs">
              Opciones de comodidad y ergonomía según la pantalla y el flujo de este usuario.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="flex items-center justify-between p-3 rounded-xl border border-border/60 bg-muted/20">
              <div className="space-y-0.5 pr-2">
                <Label className="text-sm font-medium flex items-center gap-1.5">
                  <Volume2 className="h-4 w-4 text-primary" />
                  Sonido de Confirmación (Beep de Escaneo)
                </Label>
                <p className="text-xs text-muted-foreground">
                  Emite un tono audible cada vez que se escanea o añade un artículo al carrito.
                </p>
              </div>
              <Switch
                checked={settings.soundBeepOnScan}
                onCheckedChange={(val) => setSettings({ ...settings, soundBeepOnScan: val })}
              />
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl border border-border/60 bg-muted/20">
              <div className="space-y-0.5 pr-2">
                <Label className="text-sm font-medium flex items-center gap-1.5">
                  <Scan className="h-4 w-4 text-primary" />
                  Interfaz Optimizada para Pantalla Táctil
                </Label>
                <p className="text-xs text-muted-foreground">
                  Aumenta el tamaño táctil de los botones numéricos y controles en este monitor.
                </p>
              </div>
              <Switch
                checked={settings.touchOptimizedUi}
                onCheckedChange={(val) => setSettings({ ...settings, touchOptimizedUi: val })}
              />
            </div>
          </CardContent>
          <CardFooter className="border-t bg-muted/10 flex justify-between py-3">
            <p className="text-xs text-muted-foreground">
              Estos ajustes se almacenan en la memoria local de este navegador y ordenador.
            </p>
            <Button size="sm" onClick={handleSave}>
              <Check className="mr-2 h-4 w-4" />
              Guardar Ajustes de esta Terminal
            </Button>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
