'use client';

import {
  Check,
  Copy,
  Download,
  Laptop,
  Monitor,
  Printer,
  RefreshCw,
  RotateCcw,
  Save,
  Scale,
  Scan,
  SlidersHorizontal,
  Volume2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { PrintableReceipt, type ReceiptData } from '@/components/printable-receipt';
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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { useAuth } from '@/context/auth-context';
import { useToast } from '@/hooks/use-toast';
import {
  DEFAULT_PRINT_CONFIG,
  type DocumentPrintChannel,
  discoverLocalPrinters,
  executePrintJob,
  type HostPrinterInfo,
  loadWorkstationPrintConfig,
  type PaperFormat,
  PRINT_METHOD_LABELS,
  type PrinterProfile,
  type PrintMethod,
  saveWorkstationPrintConfig,
  type WorkstationPrintConfig,
} from '@/lib/print-service';
import { getBranches, getPosTerminals } from '@/lib/servicios';
import type { Branch, PosTerminal } from '@/lib/settings-service';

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
const KIOSK_SHORTCUT_CMD =
  '"C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe" --kiosk-printing --app=https://diferacsa.sa.com.gt/tpv';

const CHANNEL_ORDER: DocumentPrintChannel[] = [
  'ticket_tpv',
  'cash_receipt',
  'document_letter',
  'delivery_manifest',
];

export default function WorkstationTerminalSettingsPage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const [terminals, setTerminals] = useState<PosTerminal[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [settings, setSettings] = useState<WorkstationSettings>(DEFAULT_WORKSTATION_SETTINGS);
  const [printConfig, setPrintConfig] = useState<WorkstationPrintConfig>(DEFAULT_PRINT_CONFIG);

  // Detección de impresoras instaladas en la PC host vía Puente Local Windows
  const [bridgeOnline, setBridgeOnline] = useState(false);
  const [bridgeHost, setBridgeHost] = useState<string | null>(null);
  const [hostPrinters, setHostPrinters] = useState<HostPrinterInfo[]>([]);
  const [detectingPrinters, setDetectingPrinters] = useState(false);
  const [testingChannel, setTestingChannel] = useState<DocumentPrintChannel | null>(null);
  const [statusMessage, setStatusMessage] = useState('');

  // Nodo oculto para prueba real de impresión
  const [testReceiptData, setTestReceiptData] = useState<ReceiptData | null>(null);
  const testReceiptRef = useRef<HTMLDivElement>(null);

  const handleDetectPrinters = useCallback(
    async (urlOverride?: string, silent = false) => {
      setDetectingPrinters(true);
      const targetUrl = urlOverride ?? printConfig.bridgeUrl;
      const result = await discoverLocalPrinters(targetUrl);
      setBridgeOnline(result.online);
      setBridgeHost(result.host ?? null);
      setHostPrinters(result.printers);
      setDetectingPrinters(false);

      if (result.online) {
        const msg = `Puente conectado (${result.host || 'PC Local'}): ${result.printers.length} impresora(s) detectada(s).`;
        setStatusMessage(msg);
        if (!silent) {
          toast({ title: 'Impresoras de Windows detectadas', description: msg });
        }
      } else {
        setStatusMessage(
          'Puente Local no activo en esta PC. Puedes usar Impresión Directa (Iframe / --kiosk-printing) o Vista Previa PDF.',
        );
        if (!silent) {
          toast({
            title: 'Puente Local no detectado',
            description:
              'Ejecuta Iniciar-Puente-Impresion-Diferacsa.bat en Windows para listar tus impresoras instaladas y enviar ESC/POS directo.',
          });
        }
      }
    },
    [printConfig.bridgeUrl, toast],
  );

  useEffect(() => {
    async function loadData() {
      try {
        const [terminalsData, branchesData] = await Promise.all([getPosTerminals(), getBranches()]);
        setTerminals(terminalsData);
        setBranches(branchesData);

        if (typeof window !== 'undefined') {
          const saved = window.localStorage.getItem(STORAGE_KEY);
          if (saved) {
            try {
              const parsed = JSON.parse(saved) as Partial<WorkstationSettings>;
              setSettings((prev) => ({ ...prev, ...parsed }));
            } catch {
              // Ignorar configuración local corrupta
            }
          } else if (terminalsData.length > 0) {
            setSettings((prev) => ({
              ...prev,
              assignedTerminalId: terminalsData[0].id.toString(),
              assignedBranchId: branchesData[0]?.id.toString() || '1',
              assignedUserName: user?.name || '',
            }));
          }

          const loadedPrint = loadWorkstationPrintConfig();
          setPrintConfig(loadedPrint);
          const detected = await discoverLocalPrinters(loadedPrint.bridgeUrl);
          setBridgeOnline(detected.online);
          setBridgeHost(detected.host ?? null);
          setHostPrinters(detected.printers);
        }
      } catch (err) {
        console.error('Error cargando terminales o sucursales:', err);
      }
    }
    void loadData();
  }, [user]);

  const updateProfile = <K extends keyof PrinterProfile>(
    channel: DocumentPrintChannel,
    field: K,
    value: PrinterProfile[K],
  ) => {
    setPrintConfig((prev) => ({
      ...prev,
      profiles: {
        ...prev.profiles,
        [channel]: {
          ...prev.profiles[channel],
          [field]: value,
        },
      },
    }));
  };

  const handleSave = () => {
    const tpvProfile = printConfig.profiles.ticket_tpv;
    const syncedSettings: WorkstationSettings = {
      ...settings,
      printerWidth: tpvProfile.paperFormat === '58mm' ? '58' : '80',
      receiptFormat:
        printConfig.profiles.cash_receipt.paperFormat === 'letter' ? 'standard_pdf' : 'ticket_80mm',
      autoOpenCashDrawer: tpvProfile.openCashDrawer,
      autoCutPaper: tpvProfile.autoCutPaper,
    };

    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(syncedSettings));
      saveWorkstationPrintConfig(printConfig);
    }
    setSettings(syncedSettings);
    setStatusMessage('Ajustes de estación e impresoras guardados en esta PC.');
    toast({
      title: 'Ajustes de Estación e Impresoras Guardados',
      description:
        'Cada impresora y método de impresión quedó configurado de forma individual para este ordenador.',
    });
  };

  const handleReset = () => {
    setSettings({
      ...DEFAULT_WORKSTATION_SETTINGS,
      assignedTerminalId: terminals[0]?.id.toString() || '1',
      assignedBranchId: branches[0]?.id.toString() || '1',
      assignedUserName: user?.name || '',
    });
    setPrintConfig(structuredClone(DEFAULT_PRINT_CONFIG));
    toast({
      title: 'Valores restablecidos',
      description: 'Se han restaurado los valores predeterminados de estación e impresión.',
    });
  };

  const handleCopyKioskCmd = async () => {
    try {
      await navigator.clipboard.writeText(KIOSK_SHORTCUT_CMD);
      toast({
        title: 'Comando copiado',
        description: 'Pégalo en el destino de tu acceso directo de Chrome/Edge en Windows.',
      });
    } catch {
      toast({
        title: 'No se pudo copiar automáticamente',
        description: 'Selecciona y copia el comando mostrado en pantalla.',
        variant: 'destructive',
      });
    }
  };

  const handleTestPrint = async (channel: DocumentPrintChannel) => {
    const profile = printConfig.profiles[channel];
    const currentBranch =
      branches.find((b) => b.id.toString() === settings.assignedBranchId) || branches[0];
    const currentTerminal = terminals.find((t) => t.id.toString() === settings.assignedTerminalId);

    const sampleReceipt: ReceiptData = {
      invoiceId: `PRUEBA-${channel.toUpperCase()}`,
      paymentMethod: 'Efectivo',
      total: 125.5,
      amountReceived: 150,
      changeAmount: 24.5,
      widthMm: profile.paperFormat === '58mm' ? '58' : '80',
      sellerName: user?.name || settings.assignedUserName || 'Prueba Estación',
      terminalName: currentTerminal?.name || settings.workstationName,
      footerNote: printConfig.ticketFooterNote,
      companyInfo: {
        name: 'Diferacsa - Ferretería González',
        nit: '5489119-1',
        address: currentBranch?.address || 'Tacaná, San Marcos',
        phone: '77703362',
        logoUrl: '',
      },
      branchInfo: currentBranch,
      customer: {
        id: '0',
        name: 'CONSUMIDOR FINAL (PRUEBA DE IMPRESION)',
        nit: 'C/F',
      },
      cart: [
        {
          sku: 'TEST-01',
          name: 'Martillo Carpintero 16oz (Prueba)',
          qty: 1,
          qtyDelivered: 1,
          price: 85.5,
        },
        {
          sku: 'TEST-02',
          name: 'Clavo Galvanizado 2" (Lb)',
          qty: 2,
          qtyDelivered: 2,
          price: 20,
        },
      ],
    };

    setTestingChannel(channel);
    setTestReceiptData(sampleReceipt);
    // Esperar render del ticket de prueba antes de ejecutar impresión
    setTimeout(async () => {
      try {
        saveWorkstationPrintConfig(printConfig);
        const result = await executePrintJob({
          channel,
          element: testReceiptRef.current,
          receiptData: sampleReceipt,
          overrideProfile: profile,
        });
        toast({
          title: result.ok ? 'Prueba de impresión ejecutada' : 'Error en prueba de impresión',
          description: result.message,
          variant: result.ok ? 'default' : 'destructive',
        });
      } finally {
        setTestingChannel(null);
        setTestReceiptData(null);
      }
    }, 180);
  };

  return (
    <div className="flex-1 space-y-6 p-4 sm:p-6 max-w-6xl mx-auto">
      {/* Encabezado */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
              <SlidersHorizontal className="h-6 w-6 text-primary" />
              Ajustes de Terminal, Estación e Impresoras
            </h1>
            <Badge variant="outline" className="text-xs bg-muted/60">
              Equipo Local
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            Configura esta computadora física, el comportamiento individual de cada impresora
            instalada en Windows y las preferencias del puesto.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={handleReset}>
            <RotateCcw className="mr-2 h-4 w-4" />
            Restablecer
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={handleSave}
            className="bg-primary hover:bg-primary/90 text-primary-foreground"
          >
            <Save className="mr-2 h-4 w-4" />
            Guardar Ajustes
          </Button>
        </div>
      </div>

      {statusMessage && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-primary/20 bg-primary/5 px-4 py-2.5 text-xs text-foreground"
        >
          {statusMessage}
        </div>
      )}

      {/* Centro de Impresión Multi-Modo y Multi-Impresora */}
      <Card className="border border-border/80 shadow-sm">
        <CardHeader className="pb-3">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div>
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <Printer className="h-4 w-4 text-primary" />
                Centro de Impresión y Enrutamiento por Impresora (PC Host)
              </CardTitle>
              <CardDescription className="text-xs mt-1">
                Elige individualmente para cada tipo de documento entre{' '}
                <strong>Impresión Directa (Iframe / --kiosk-printing)</strong>,{' '}
                <strong>Puente Local Windows (ESC/POS + Multi-Impresora sin ventana)</strong> o{' '}
                <strong>Vista Previa PDF</strong>.
              </CardDescription>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <Badge
                variant={bridgeOnline ? 'default' : 'secondary'}
                className={
                  bridgeOnline ? 'bg-emerald-600 hover:bg-emerald-600 text-white gap-1' : 'gap-1'
                }
              >
                {bridgeOnline ? (
                  <>
                    <Wifi className="h-3 w-3" />
                    Puente Conectado ({hostPrinters.length} imp.)
                  </>
                ) : (
                  <>
                    <WifiOff className="h-3 w-3" />
                    Puente Local Inactivo
                  </>
                )}
              </Badge>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={detectingPrinters}
                onClick={() => void handleDetectPrinters()}
              >
                <RefreshCw
                  className={`mr-1.5 h-3.5 w-3.5 ${detectingPrinters ? 'animate-spin' : ''}`}
                />
                Detectar Impresoras de Windows
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-5">
          {/* Barra de configuración del Puente Local + Kiosk Printing */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 rounded-xl border bg-muted/20 p-4">
            <div className="space-y-2">
              <Label htmlFor="bridgeUrl" className="text-xs font-semibold">
                Opción B — Puente Local Windows (Multi-Impresora ESC/POS sin ventana)
              </Label>
              <div className="flex gap-2">
                <Input
                  id="bridgeUrl"
                  value={printConfig.bridgeUrl}
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  onChange={(e) =>
                    setPrintConfig((prev) => ({ ...prev, bridgeUrl: e.target.value }))
                  }
                  placeholder="http://127.0.0.1:18421"
                  className="h-9 text-xs font-mono"
                />
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <Button type="button" size="sm" asChild>
                  <a
                    href="/downloads/Instalar-Puente-Diferacsa.bat"
                    download="Instalar-Puente-Diferacsa.bat"
                  >
                    <Download className="mr-1.5 h-3.5 w-3.5" />
                    Instalador Automático 1-Clic (Windows)
                  </a>
                </Button>
                <Button type="button" variant="secondary" size="sm" asChild>
                  <a
                    href="/downloads/diferacsa-print-bridge.ps1"
                    download="diferacsa-print-bridge.ps1"
                  >
                    <Download className="mr-1.5 h-3.5 w-3.5" />
                    Script Portable (.ps1)
                  </a>
                </Button>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Haz doble clic en <code>Instalar-Puente-Diferacsa.bat</code> en tu PC Windows: se
                auto-instala en segundo plano (sin ventana negra), arranca solo con Windows, crea el
                acceso directo <strong>Diferacsa TPV</strong> y detecta tus impresoras
                {bridgeHost ? ` (${bridgeHost})` : ''}.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="kioskCmd" className="text-xs font-semibold">
                Opción A — Acceso Directo Chrome/Edge sin Ventana (--kiosk-printing)
              </Label>
              <div className="flex gap-2">
                <Input
                  id="kioskCmd"
                  readOnly
                  value={KIOSK_SHORTCUT_CMD}
                  className="h-9 text-[11px] font-mono bg-background"
                />
                <Button type="button" variant="outline" size="sm" onClick={handleCopyKioskCmd}>
                  <Copy className="h-3.5 w-3.5" />
                </Button>
              </div>
              <p className="text-[11px] text-muted-foreground">
                No requiere instalar ningún programa: inicia Chrome/Edge con este comando y elige el
                método <strong>Directo (Iframe)</strong> abajo para imprimir sin diálogo a la
                impresora predeterminada de Windows.
              </p>
            </div>
          </div>

          {/* Perfiles individuales por cada tipo de documento / impresora */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {CHANNEL_ORDER.map((channel) => {
              const profile = printConfig.profiles[channel];
              const isThermal = profile.paperFormat === '80mm' || profile.paperFormat === '58mm';

              return (
                <div
                  key={channel}
                  className="rounded-xl border border-border/80 bg-card p-4 space-y-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-foreground">{profile.label}</h3>
                      <p className="text-[11px] text-muted-foreground">{profile.description}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Label htmlFor={`enabled-${channel}`} className="text-[11px]">
                        Activo
                      </Label>
                      <Switch
                        id={`enabled-${channel}`}
                        checked={profile.enabled}
                        onCheckedChange={(val) => updateProfile(channel, 'enabled', val)}
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor={`method-${channel}`} className="text-xs font-semibold">
                      Método de Impresión
                    </Label>
                    <Select
                      value={profile.method}
                      onValueChange={(val: PrintMethod) => updateProfile(channel, 'method', val)}
                    >
                      <SelectTrigger id={`method-${channel}`} className="h-9 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {(Object.keys(PRINT_METHOD_LABELS) as PrintMethod[]).map((m) => (
                          <SelectItem key={m} value={m}>
                            {PRINT_METHOD_LABELS[m].label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Selector de Impresora física de la PC host */}
                  <div className="space-y-1.5">
                    <Label htmlFor={`printer-${channel}`} className="text-xs font-semibold">
                      Impresora Asignada en esta PC
                    </Label>
                    {hostPrinters.length > 0 ? (
                      <Select
                        value={profile.printerName || '__default__'}
                        onValueChange={(val) =>
                          updateProfile(channel, 'printerName', val === '__default__' ? '' : val)
                        }
                      >
                        <SelectTrigger id={`printer-${channel}`} className="h-9 text-xs">
                          <SelectValue placeholder="Impresora predeterminada de Windows" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__default__">Predeterminada de Windows</SelectItem>
                          {hostPrinters.map((p) => (
                            <SelectItem key={p.name} value={p.name}>
                              {p.name} {p.isDefault ? '(Predeterminada)' : ''} · {p.port}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <Input
                        id={`printer-${channel}`}
                        value={profile.printerName}
                        onChange={(e) => updateProfile(channel, 'printerName', e.target.value)}
                        placeholder="Vacío = Predeterminada de Windows (o escribe el nombre exacto)"
                        className="h-9 text-xs"
                      />
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor={`format-${channel}`} className="text-xs font-semibold">
                        Formato / Ancho
                      </Label>
                      <Select
                        value={profile.paperFormat}
                        onValueChange={(val: PaperFormat) =>
                          updateProfile(channel, 'paperFormat', val)
                        }
                      >
                        <SelectTrigger id={`format-${channel}`} className="h-9 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="80mm">Ticket Térmico 80mm</SelectItem>
                          <SelectItem value="58mm">Ticket Térmico 58mm</SelectItem>
                          <SelectItem value="letter">Hoja Carta (Letter)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor={`copies-${channel}`} className="text-xs font-semibold">
                        Copias
                      </Label>
                      <Select
                        value={String(profile.copies)}
                        onValueChange={(val) => updateProfile(channel, 'copies', Number(val))}
                      >
                        <SelectTrigger id={`copies-${channel}`} className="h-9 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="1">1 copia</SelectItem>
                          <SelectItem value="2">2 copias</SelectItem>
                          <SelectItem value="3">3 copias</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {profile.method === 'local_agent' && (
                    <div className="space-y-1.5">
                      <Label htmlFor={`fallback-${channel}`} className="text-xs font-semibold">
                        Respaldo automático si el Puente Local está apagado
                      </Label>
                      <Select
                        value={profile.fallbackMethod}
                        onValueChange={(val: 'silent_iframe' | 'pdf_preview') =>
                          updateProfile(channel, 'fallbackMethod', val)
                        }
                      >
                        <SelectTrigger id={`fallback-${channel}`} className="h-8 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="silent_iframe">
                            Directo (Iframe / --kiosk-printing)
                          </SelectItem>
                          <SelectItem value="pdf_preview">Vista Previa PDF</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  <div className="space-y-2 pt-1 border-t">
                    <div className="flex items-center justify-between">
                      <Label htmlFor={`auto-${channel}`} className="text-xs">
                        Imprimir automáticamente al confirmar
                      </Label>
                      <Switch
                        id={`auto-${channel}`}
                        checked={profile.autoPrintOnCheckout}
                        onCheckedChange={(val) =>
                          updateProfile(channel, 'autoPrintOnCheckout', val)
                        }
                      />
                    </div>

                    {isThermal && (
                      <>
                        <div className="flex items-center justify-between">
                          <Label htmlFor={`drawer-${channel}`} className="text-xs">
                            Abrir gaveta de dinero (efectivo · ESC/POS)
                          </Label>
                          <Switch
                            id={`drawer-${channel}`}
                            checked={profile.openCashDrawer}
                            onCheckedChange={(val) => updateProfile(channel, 'openCashDrawer', val)}
                          />
                        </div>
                        <div className="flex items-center justify-between">
                          <Label htmlFor={`cut-${channel}`} className="text-xs">
                            Corte automático de papel (guillotina ESC/POS)
                          </Label>
                          <Switch
                            id={`cut-${channel}`}
                            checked={profile.autoCutPaper}
                            onCheckedChange={(val) => updateProfile(channel, 'autoCutPaper', val)}
                          />
                        </div>
                      </>
                    )}
                  </div>

                  <div className="pt-1 flex justify-end">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={testingChannel === channel}
                      onClick={() => void handleTestPrint(channel)}
                    >
                      <Printer className="mr-1.5 h-3.5 w-3.5" />
                      {testingChannel === channel ? 'Enviando prueba...' : 'Probar Impresión'}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ticketFooterNote" className="text-xs font-semibold">
              Nota al pie del ticket térmico (Garantía / Devoluciones)
            </Label>
            <Input
              id="ticketFooterNote"
              value={printConfig.ticketFooterNote}
              onChange={(e) =>
                setPrintConfig((prev) => ({ ...prev, ticketFooterNote: e.target.value }))
              }
              placeholder="Ej. No se aceptan cambios ni devoluciones sin comprobante."
              className="h-9 text-sm"
            />
          </div>
        </CardContent>
      </Card>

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
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">
                Sucursal Predeterminada para este Puesto
              </Label>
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

        {/* Tarjeta 2: Otros Periféricos y Ergonomía */}
        <Card className="border border-border/80 shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Monitor className="h-4 w-4 text-primary" />
              Otros Periféricos y Preferencias de Interfaz
            </CardTitle>
            <CardDescription className="text-xs">
              Báscula local, sonido de escáner y ergonomía de pantalla táctil en este monitor.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label
                htmlFor="scalePort"
                className="text-xs font-semibold flex items-center gap-1.5"
              >
                <Scale className="h-3.5 w-3.5 text-muted-foreground" />
                Puerto Serial de Báscula Local
              </Label>
              <Input
                id="scalePort"
                value={settings.scalePort}
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                onChange={(e) => setSettings({ ...settings, scalePort: e.target.value })}
                placeholder="COM1, COM3 o /dev/ttyUSB0"
                className="h-9 text-sm"
              />
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl border border-border/60 bg-muted/20">
              <div className="space-y-0.5 pr-2">
                <Label
                  htmlFor="soundBeep"
                  className="text-sm font-medium flex items-center gap-1.5"
                >
                  <Volume2 className="h-4 w-4 text-primary" />
                  Sonido de Confirmación (Beep de Escaneo)
                </Label>
                <p className="text-xs text-muted-foreground">
                  Emite un tono audible cada vez que se escanea o añade un artículo al carrito.
                </p>
              </div>
              <Switch
                id="soundBeep"
                checked={settings.soundBeepOnScan}
                onCheckedChange={(val) => setSettings({ ...settings, soundBeepOnScan: val })}
              />
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl border border-border/60 bg-muted/20">
              <div className="space-y-0.5 pr-2">
                <Label htmlFor="touchUi" className="text-sm font-medium flex items-center gap-1.5">
                  <Scan className="h-4 w-4 text-primary" />
                  Interfaz Optimizada para Pantalla Táctil
                </Label>
                <p className="text-xs text-muted-foreground">
                  Aumenta el tamaño táctil de los botones numéricos y controles en este monitor.
                </p>
              </div>
              <Switch
                id="touchUi"
                checked={settings.touchOptimizedUi}
                onCheckedChange={(val) => setSettings({ ...settings, touchOptimizedUi: val })}
              />
            </div>
          </CardContent>
          <CardFooter className="border-t bg-muted/10 flex justify-between py-3">
            <p className="text-xs text-muted-foreground">
              Guardado localmente para esta computadora específica.
            </p>
            <Button type="button" size="sm" onClick={handleSave}>
              <Check className="mr-2 h-4 w-4" />
              Guardar Todo
            </Button>
          </CardFooter>
        </Card>
      </div>

      {/* Contenedor oculto para renderizar pruebas reales de impresión */}
      <div className="fixed -left-[9999px] top-0 pointer-events-none" aria-hidden="true">
        <div ref={testReceiptRef}>
          {testReceiptData && <PrintableReceipt {...testReceiptData} />}
        </div>
      </div>
    </div>
  );
}
