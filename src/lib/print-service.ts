import type { ReceiptData } from '@/components/printable-receipt';

export type PrintMethod = 'silent_iframe' | 'local_agent' | 'pdf_preview';
export type PaperFormat = '80mm' | '58mm' | 'letter';
export type DocumentPrintChannel =
  | 'ticket_tpv'
  | 'cash_receipt'
  | 'document_letter'
  | 'delivery_manifest';

export interface HostPrinterInfo {
  name: string;
  driver: string;
  port: string;
  isDefault: boolean;
  status: string;
}

export interface PrinterProfile {
  channel: DocumentPrintChannel;
  label: string;
  description: string;
  enabled: boolean;
  method: PrintMethod;
  fallbackMethod: Exclude<PrintMethod, 'local_agent'>;
  printerName: string;
  paperFormat: PaperFormat;
  copies: number;
  autoPrintOnCheckout: boolean;
  openCashDrawer: boolean;
  autoCutPaper: boolean;
}

export interface WorkstationPrintConfig {
  bridgeUrl: string;
  ticketFooterNote: string;
  profiles: Record<DocumentPrintChannel, PrinterProfile>;
}

export interface PrintExecutionResult {
  ok: boolean;
  usedMethod: PrintMethod;
  fallbackUsed: boolean;
  printerName?: string;
  message: string;
}

export const PRINT_CONFIG_STORAGE_KEY = 'diferacsa:print_config_v1';
export const DEFAULT_BRIDGE_URL = 'http://127.0.0.1:18421';

export const PRINT_METHOD_LABELS: Record<PrintMethod, { label: string; short: string }> = {
  silent_iframe: {
    label: 'Impresión Directa Windows (Iframe / --kiosk-printing)',
    short: 'Directo (Iframe)',
  },
  local_agent: {
    label: 'Puente Local Windows (ESC/POS + Multi-Impresora sin ventana)',
    short: 'Puente Local ESC/POS',
  },
  pdf_preview: {
    label: 'Vista Previa PDF en nueva pestaña (Comportamiento actual)',
    short: 'Vista Previa PDF',
  },
};

export const DEFAULT_PRINT_CONFIG: WorkstationPrintConfig = {
  bridgeUrl: DEFAULT_BRIDGE_URL,
  ticketFooterNote: 'No se aceptan cambios ni devoluciones sin comprobante.',
  profiles: {
    ticket_tpv: {
      channel: 'ticket_tpv',
      label: 'Tickets TPV (Ventas y Apartados)',
      description: 'Comprobantes rápidos emitidos desde el Punto de Venta.',
      enabled: true,
      method: 'silent_iframe',
      fallbackMethod: 'silent_iframe',
      printerName: '',
      paperFormat: '80mm',
      copies: 1,
      autoPrintOnCheckout: true,
      openCashDrawer: true,
      autoCutPaper: true,
    },
    cash_receipt: {
      channel: 'cash_receipt',
      label: 'Recibos de Caja y Reporte Z',
      description: 'Cobros en caja central, abonos de clientes y cierres de turno.',
      enabled: true,
      method: 'silent_iframe',
      fallbackMethod: 'silent_iframe',
      printerName: '',
      paperFormat: '80mm',
      copies: 1,
      autoPrintOnCheckout: true,
      openCashDrawer: true,
      autoCutPaper: true,
    },
    document_letter: {
      channel: 'document_letter',
      label: 'Facturas Carta, Cotizaciones y Pedidos',
      description: 'Documentos tamaño carta para impresora láser o inyección de tinta.',
      enabled: true,
      method: 'pdf_preview',
      fallbackMethod: 'pdf_preview',
      printerName: '',
      paperFormat: 'letter',
      copies: 1,
      autoPrintOnCheckout: false,
      openCashDrawer: false,
      autoCutPaper: false,
    },
    delivery_manifest: {
      channel: 'delivery_manifest',
      label: 'Manifiestos de Ruta, Bodega y Taller',
      description: 'Hojas de despacho, traslados entre sucursales y órdenes de taller.',
      enabled: true,
      method: 'pdf_preview',
      fallbackMethod: 'pdf_preview',
      printerName: '',
      paperFormat: 'letter',
      copies: 1,
      autoPrintOnCheckout: false,
      openCashDrawer: false,
      autoCutPaper: false,
    },
  },
};

export function loadWorkstationPrintConfig(): WorkstationPrintConfig {
  if (typeof window === 'undefined') {
    return structuredClone(DEFAULT_PRINT_CONFIG);
  }
  try {
    const raw = window.localStorage.getItem(PRINT_CONFIG_STORAGE_KEY);
    if (!raw) {
      return structuredClone(DEFAULT_PRINT_CONFIG);
    }
    const parsed = JSON.parse(raw) as Partial<WorkstationPrintConfig>;
    const mergedProfiles = { ...DEFAULT_PRINT_CONFIG.profiles };
    if (parsed.profiles) {
      for (const key of Object.keys(mergedProfiles) as DocumentPrintChannel[]) {
        if (parsed.profiles[key]) {
          mergedProfiles[key] = {
            ...DEFAULT_PRINT_CONFIG.profiles[key],
            ...parsed.profiles[key],
            channel: key,
          };
        }
      }
    }
    return {
      bridgeUrl: parsed.bridgeUrl?.trim() || DEFAULT_BRIDGE_URL,
      ticketFooterNote:
        typeof parsed.ticketFooterNote === 'string'
          ? parsed.ticketFooterNote
          : DEFAULT_PRINT_CONFIG.ticketFooterNote,
      profiles: mergedProfiles,
    };
  } catch {
    return structuredClone(DEFAULT_PRINT_CONFIG);
  }
}

export function saveWorkstationPrintConfig(config: WorkstationPrintConfig): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(PRINT_CONFIG_STORAGE_KEY, JSON.stringify(config));
}

export function getChannelPrintProfile(channel: DocumentPrintChannel): PrinterProfile {
  const config = loadWorkstationPrintConfig();
  return config.profiles[channel] ?? DEFAULT_PRINT_CONFIG.profiles[channel];
}

/**
 * Consulta al Puente Local Windows (127.0.0.1:18421) para descubrir
 * todas las impresoras instaladas en el sistema operativo del usuario.
 */
export async function discoverLocalPrinters(
  bridgeUrl = DEFAULT_BRIDGE_URL,
): Promise<{ online: boolean; host?: string; printers: HostPrinterInfo[]; error?: string }> {
  const base = bridgeUrl.replace(/\/+$/, '');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    const res = await fetch(`${base}/printers`, {
      method: 'GET',
      signal: controller.signal,
    });
    if (!res.ok) {
      return { online: false, printers: [], error: `HTTP ${res.status}` };
    }
    const data = (await res.json()) as {
      host?: string;
      printers?: HostPrinterInfo[];
    };
    return {
      online: true,
      host: data.host,
      printers: Array.isArray(data.printers) ? data.printers : [],
    };
  } catch (err) {
    return {
      online: false,
      printers: [],
      error: err instanceof Error ? err.message : 'Puente local no detectado',
    };
  } finally {
    clearTimeout(timer);
  }
}

function normalizeAsciiForEscPos(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7E]/g, ' ');
}

function padRight(text: string, width: number): string {
  const clean = normalizeAsciiForEscPos(text);
  return clean.length >= width ? clean.slice(0, width) : clean + ' '.repeat(width - clean.length);
}

function padLeft(text: string, width: number): string {
  const clean = normalizeAsciiForEscPos(text);
  return clean.length >= width ? clean.slice(0, width) : ' '.repeat(width - clean.length) + clean;
}

function formatLineColumns(left: string, right: string, totalWidth: number): string {
  const r = normalizeAsciiForEscPos(right);
  const maxLeft = Math.max(4, totalWidth - r.length - 1);
  const l = normalizeAsciiForEscPos(left).slice(0, maxLeft);
  const spaces = Math.max(1, totalWidth - l.length - r.length);
  return `${l}${' '.repeat(spaces)}${r}`;
}

/**
 * Construye secuencia binaria ESC/POS estándar (compatible con Epson, Star, Xprinter,
 * Bixolon, 3nStar, Sat, etc.) con soporte de 58mm (32 cols) y 80mm (48 cols),
 * apertura de gaveta RJ11 y corte automático de papel.
 */
export function buildEscPosReceiptBytes(
  receipt: ReceiptData,
  profile: Pick<PrinterProfile, 'paperFormat' | 'openCashDrawer' | 'autoCutPaper'>,
  footerNote?: string,
): Uint8Array {
  const cols = profile.paperFormat === '58mm' ? 32 : 48;
  const sep = '-'.repeat(cols);
  const dsep = '='.repeat(cols);

  const chunks: number[] = [];
  const pushBytes = (...bytes: number[]) => {
    for (const b of bytes) chunks.push(b);
  };
  const pushText = (line: string) => {
    const clean = normalizeAsciiForEscPos(line);
    for (let i = 0; i < clean.length; i++) {
      chunks.push(clean.charCodeAt(i));
    }
    chunks.push(0x0a); // LF
  };

  // Inicializar impresora (ESC @)
  pushBytes(0x1b, 0x40);

  // Abrir gaveta RJ11 si corresponde (solo efectivo cuando está habilitado)
  const isCash = receipt.paymentMethod.toLowerCase().includes('efectivo');
  if (profile.openCashDrawer && isCash) {
    // ESC p m t1 t2 (Pin 2, 50ms ON, 500ms OFF)
    pushBytes(0x1b, 0x70, 0x00, 0x19, 0xfa);
  }

  // Centrado + Negrita para cabecera
  pushBytes(0x1b, 0x61, 0x01); // Center
  pushBytes(0x1b, 0x45, 0x01); // Bold ON
  const displayName = receipt.branchInfo?.name || receipt.companyInfo.name || 'DIFERACSA';
  pushText(displayName.toUpperCase());
  pushBytes(0x1b, 0x45, 0x00); // Bold OFF

  const displayAddress = receipt.branchInfo?.address || receipt.companyInfo.address || '';
  if (displayAddress) pushText(displayAddress.toUpperCase());
  pushText(`NIT: ${receipt.companyInfo.nit} | TEL: ${receipt.companyInfo.phone}`);
  pushText(dsep);

  // Izquierda para metadatos
  pushBytes(0x1b, 0x61, 0x00);
  const now = new Date();
  pushText(`DOC: ${receipt.invoiceId}`);
  pushText(
    `FECHA: ${now.toLocaleDateString('es-GT')} ${now.toLocaleTimeString('es-GT', { hour: '2-digit', minute: '2-digit' })}`,
  );
  pushText(`CLIENTE: ${receipt.customer.name.toUpperCase()}`);
  pushText(`NIT: ${(receipt.customer.nit || 'C/F').toUpperCase()}`);
  if (receipt.sellerName) pushText(`ATENDIO: ${receipt.sellerName.toUpperCase()}`);
  if (receipt.terminalName) pushText(`TERMINAL: ${receipt.terminalName.toUpperCase()}`);
  pushText(sep);

  // Encabezado de detalle
  if (cols >= 48) {
    pushText(
      `${padRight('CANT', 5)} ${padRight('PRODUCTO', 22)} ${padLeft('P.U.', 9)} ${padLeft('SUBT', 9)}`,
    );
  } else {
    pushText(`${padRight('CANT', 4)} ${padRight('PRODUCTO', 16)} ${padLeft('SUBT', 10)}`);
  }
  pushText(sep);

  for (const item of receipt.cart) {
    const subtotal = item.qty * item.price;
    if (cols >= 48) {
      pushText(
        `${padRight(String(item.qty), 5)} ${padRight(item.name.toUpperCase(), 22)} ${padLeft(`Q${item.price.toFixed(2)}`, 9)} ${padLeft(`Q${subtotal.toFixed(2)}`, 9)}`,
      );
    } else {
      pushText(
        `${padRight(String(item.qty), 4)} ${padRight(item.name.toUpperCase(), 16)} ${padLeft(`Q${subtotal.toFixed(2)}`, 10)}`,
      );
    }
  }

  pushText(dsep);
  pushBytes(0x1b, 0x45, 0x01); // Bold ON
  pushText(formatLineColumns('TOTAL A PAGAR:', `Q${receipt.total.toFixed(2)}`, cols));
  pushBytes(0x1b, 0x45, 0x00); // Bold OFF
  pushText(formatLineColumns('FORMA DE PAGO:', receipt.paymentMethod.toUpperCase(), cols));

  if (typeof receipt.amountReceived === 'number' && receipt.amountReceived > 0) {
    pushText(formatLineColumns('RECIBIDO:', `Q${receipt.amountReceived.toFixed(2)}`, cols));
    const change = Math.max(0, receipt.changeAmount ?? receipt.amountReceived - receipt.total);
    pushText(formatLineColumns('VUELTO:', `Q${change.toFixed(2)}`, cols));
  }

  if (receipt.felData?.authNumber) {
    pushText(sep);
    pushBytes(0x1b, 0x61, 0x01); // Center
    pushText('DOCUMENTO TRIBUTARIO ELECTRONICO (FEL)');
    pushText(`UUID: ${receipt.felData.authNumber}`);
    pushText(`SERIE: ${receipt.felData.batch || 'FACA'}  NO: ${receipt.felData.serial || '1'}`);
    pushText('CERTIFICADOR: DIGIFACT GUATEMALA, S.A.');
  }

  pushText(sep);
  pushBytes(0x1b, 0x61, 0x01); // Center
  pushText('GRACIAS POR SU COMPRA');
  const note = footerNote || receipt.footerNote;
  if (note) pushText(note);
  pushText('DIFERACSA ERP');
  // Avance de papel
  pushBytes(0x0a, 0x0a, 0x0a, 0x0a);

  // Corte automático de papel (GS V 66 0 - partial cut with feed)
  if (profile.autoCutPaper) {
    pushBytes(0x1d, 0x56, 0x42, 0x00);
  }

  return new Uint8Array(chunks);
}

function uint8ToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

/**
 * Opción A: Impresión vectorial HTML mediante iframe oculto (sin abrir pestañas).
 * En Chrome/Edge con --kiosk-printing imprime directo a la impresora predeterminada
 * de Windows sin mostrar la ventana de personalización.
 */
export async function printViaSilentIframe(
  element: HTMLElement,
  profile: Pick<PrinterProfile, 'paperFormat' | 'copies'>,
): Promise<void> {
  const pageSize =
    profile.paperFormat === '58mm'
      ? '58mm auto'
      : profile.paperFormat === '80mm'
        ? '80mm auto'
        : 'letter portrait';
  const bodyWidth =
    profile.paperFormat === '58mm' ? '58mm' : profile.paperFormat === '80mm' ? '80mm' : '215.9mm';

  const copies = Math.max(1, Math.min(3, profile.copies || 1));

  for (let c = 0; c < copies; c++) {
    await new Promise<void>((resolve) => {
      const iframe = document.createElement('iframe');
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';
      iframe.setAttribute('aria-hidden', 'true');
      document.body.appendChild(iframe);

      const doc = iframe.contentDocument || iframe.contentWindow?.document;
      if (!doc || !iframe.contentWindow) {
        iframe.remove();
        resolve();
        return;
      }

      // Copiar hojas de estilo activas del documento padre para fidelidad total
      const styleTags = Array.from(
        document.querySelectorAll<HTMLElement>('link[rel="stylesheet"], style'),
      )
        .map((node) => node.outerHTML)
        .join('\n');

      doc.open();
      doc.write(`<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>Impresión Diferacsa</title>
  ${styleTags}
  <style>
    @page { size: ${pageSize}; margin: 0; }
    html, body {
      margin: 0 !important;
      padding: 0 !important;
      width: ${bodyWidth};
      background: #ffffff !important;
      color: #000000 !important;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
  </style>
</head>
<body>${element.outerHTML}</body>
</html>`);
      doc.close();

      const cleanup = () => {
        setTimeout(() => {
          iframe.remove();
          resolve();
        }, 350);
      };

      iframe.contentWindow.onafterprint = cleanup;
      setTimeout(() => {
        try {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
        } finally {
          // Respaldo por si el navegador no dispara onafterprint
          setTimeout(cleanup, 1200);
        }
      }, 150);
    });
  }
}

/**
 * Opción Actual: Genera PDF con html2canvas + jsPDF + autoPrint en nueva pestaña.
 */
export async function printViaPdfPreview(
  element: HTMLElement,
  profile: Pick<PrinterProfile, 'paperFormat'>,
): Promise<void> {
  const [{ default: html2canvas }, { default: jsPDF }] = await Promise.all([
    import('html2canvas'),
    import('jspdf'),
  ]);

  const canvas = await html2canvas(element, { scale: 2 });
  const imgData = canvas.toDataURL('image/png');

  if (profile.paperFormat === 'letter') {
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'letter' });
    const pageWidth = pdf.internal.pageSize.getWidth();
    const imgHeight = (canvas.height * pageWidth) / canvas.width;
    pdf.addImage(imgData, 'PNG', 0, 0, pageWidth, imgHeight);
    pdf.autoPrint();
    window.open(pdf.output('bloburl'), '_blank');
    return;
  }

  const ticketWidthMm = profile.paperFormat === '58mm' ? 58 : 80;
  const ratio = canvas.width / canvas.height;
  const ticketHeightMm = ticketWidthMm / ratio;

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [ticketWidthMm, ticketHeightMm],
  });
  pdf.addImage(imgData, 'PNG', 0, 0, ticketWidthMm, ticketHeightMm);
  pdf.autoPrint();
  window.open(pdf.output('bloburl'), '_blank');
}

/**
 * Opción B: Envía impresión directa silenciosa al Puente Local Windows de la PC host
 * (ESC/POS RAW para térmicas o HTML silencioso para impresoras carta específicas).
 */
export async function printViaLocalAgent(params: {
  bridgeUrl: string;
  profile: PrinterProfile;
  receiptData?: ReceiptData | null;
  element?: HTMLElement | null;
  footerNote?: string;
}): Promise<{ ok: boolean; error?: string }> {
  const base = params.bridgeUrl.replace(/\/+$/, '');
  const isThermal = params.profile.paperFormat === '80mm' || params.profile.paperFormat === '58mm';

  const body: Record<string, unknown> = {
    printerName: params.profile.printerName || '',
    paperFormat: params.profile.paperFormat,
    copies: Math.max(1, Math.min(3, params.profile.copies || 1)),
    openCashDrawer: params.profile.openCashDrawer,
    autoCutPaper: params.profile.autoCutPaper,
  };

  if (isThermal && params.receiptData) {
    const rawBytes = buildEscPosReceiptBytes(params.receiptData, params.profile, params.footerNote);
    body.mode = 'raw_escpos';
    body.rawBase64 = uint8ToBase64(rawBytes);
  } else if (params.element) {
    body.mode = 'html';
    body.html = params.element.outerHTML;
  } else {
    return { ok: false, error: 'No hay contenido imprimible para enviar al puente local.' };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  try {
    const res = await fetch(`${base}/print`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => `HTTP ${res.status}`);
      return { ok: false, error: errText };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'No se pudo conectar con el puente local',
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Orquestador único de impresión: ejecuta el método configurado para el canal
 * en esta PC y aplica fallback automático si el puente local no está encendido.
 */
export async function executePrintJob(params: {
  channel: DocumentPrintChannel;
  element: HTMLElement | null;
  receiptData?: ReceiptData | null;
  overrideProfile?: PrinterProfile;
}): Promise<PrintExecutionResult> {
  const config = loadWorkstationPrintConfig();
  const profile = params.overrideProfile ?? config.profiles[params.channel];

  if (!profile.enabled) {
    return {
      ok: true,
      usedMethod: profile.method,
      fallbackUsed: false,
      message: 'Impresión desactivada para este canal en esta PC.',
    };
  }

  if (profile.method === 'local_agent') {
    const agentResult = await printViaLocalAgent({
      bridgeUrl: config.bridgeUrl,
      profile,
      receiptData: params.receiptData,
      element: params.element,
      footerNote: config.ticketFooterNote,
    });
    if (agentResult.ok) {
      return {
        ok: true,
        usedMethod: 'local_agent',
        fallbackUsed: false,
        printerName: profile.printerName || 'Predeterminada de Windows',
        message: `Enviado directo a "${profile.printerName || 'impresora predeterminada'}" sin ventana.`,
      };
    }

    // Fallback automático para nunca detener la caja
    if (params.element) {
      if (profile.fallbackMethod === 'pdf_preview') {
        await printViaPdfPreview(params.element, profile);
      } else {
        await printViaSilentIframe(params.element, profile);
      }
      return {
        ok: true,
        usedMethod: profile.fallbackMethod,
        fallbackUsed: true,
        message: `Puente local apagado (${agentResult.error || 'sin conexión'}). Se usó respaldo: ${PRINT_METHOD_LABELS[profile.fallbackMethod].short}.`,
      };
    }

    return {
      ok: false,
      usedMethod: 'local_agent',
      fallbackUsed: false,
      message: agentResult.error || 'Error enviando al puente local.',
    };
  }

  if (!params.element) {
    return {
      ok: false,
      usedMethod: profile.method,
      fallbackUsed: false,
      message: 'Elemento de impresión no disponible.',
    };
  }

  if (profile.method === 'silent_iframe') {
    await printViaSilentIframe(params.element, profile);
    return {
      ok: true,
      usedMethod: 'silent_iframe',
      fallbackUsed: false,
      message: 'Ticket enviado mediante impresión directa vectorial.',
    };
  }

  await printViaPdfPreview(params.element, profile);
  return {
    ok: true,
    usedMethod: 'pdf_preview',
    fallbackUsed: false,
    message: 'Vista previa PDF abierta en nueva pestaña.',
  };
}
