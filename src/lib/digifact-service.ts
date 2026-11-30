'use client';

import type { Customer } from './data';
import type { Purchase } from './data';
import type { Branch, CompanyInfo } from './settings-service';

export interface DigifactBranchConfig {
  establishmentNumber: number; // Número de establecimiento SAT (ej: 1, 2)
  name: string;
  address: string;
  postalCode: string;
  district: string; // Municipio (ej: Tacaná)
  state: string;    // Departamento (ej: San Marcos)
  invoiceSeries?: string; // FACA, FACB
}

export interface DigifactConfig {
  enabled: boolean;
  environment: 'test' | 'production';
  taxId: string;    // NIT emisor sin guiones (ej: 54891191 o 123456)
  username: string; // Usuario Digifact (ej: USER_TEST)
  password: string; // Contraseña API Digifact
  tradeName: string;
  ivaAffiliation: 'GEN' | 'PEQ'; // Afiliación IVA (GEN 12%)
  fraseTipo: string;      // "1" (Retención ISR)
  fraseEscenario: string; // "1" (Pagos trimestrales)
  autoCertifyOnPayment: boolean;
  branches: Record<string, DigifactBranchConfig>; // branchId -> branch config
}

export interface DigifactCertifyResult {
  success: boolean;
  authNumber?: string;        // UUID SAT
  batch?: string;             // Serie SAT (ej: FACA)
  serial?: string;            // Número correlativo SAT
  enrolledTimeStamp?: string; // Fecha y hora de certificación SAT
  xmlBase64?: string;
  htmlBase64?: string;
  pdfBase64?: string;
  establishmentNumber?: number;
  errorMessage?: string;
  code?: string;
}

export interface DigifactCancelResult {
  success: boolean;
  authNumber?: string;
  code?: string;
  message?: string;
}

// Configuración predeterminada de Digifact Guatemala para Diferacsa
export const defaultDigifactConfig: DigifactConfig = {
  enabled: true,
  environment: 'test',
  taxId: '97649570',
  username: 'TESTUSER',
  password: 'n5qCf!u%',
  tradeName: 'FERRETERIA Y DISTRIBUIDORA DIFERACSA, S.A.',
  ivaAffiliation: 'GEN',
  fraseTipo: '1',
  fraseEscenario: '2',
  autoCertifyOnPayment: true,
  branches: {
    'branch-matriz': {
      establishmentNumber: 1,
      name: 'FERRETERIA GONZALEZ - CASA MATRIZ',
      address: '4A CALLE 3-15 ZONA 1',
      postalCode: '12001',
      district: 'Tacaná',
      state: 'San Marcos',
      invoiceSeries: 'FACA',
    },
    '1': {
      establishmentNumber: 1,
      name: 'FERRETERIA GONZALEZ - CASA MATRIZ',
      address: '4A CALLE 3-15 ZONA 1',
      postalCode: '12001',
      district: 'Tacaná',
      state: 'San Marcos',
      invoiceSeries: 'FACA',
    },
    'branch-sucursal-2': {
      establishmentNumber: 2,
      name: 'FERRETERIA GONZALEZ - SUCURSAL 2 SUJCHAY',
      address: 'ALDEA SUJCHAY, SECTOR CENTRAL',
      postalCode: '12001',
      district: 'Tacaná',
      state: 'San Marcos',
      invoiceSeries: 'FACB',
    },
    '2': {
      establishmentNumber: 2,
      name: 'FERRETERIA GONZALEZ - SUCURSAL 2 SUJCHAY',
      address: 'ALDEA SUJCHAY, SECTOR CENTRAL',
      postalCode: '12001',
      district: 'Tacaná',
      state: 'San Marcos',
      invoiceSeries: 'FACB',
    },
  },
};

const DIGIFACT_CONFIG_KEY = 'simplygest:digifact_config';
let memoryDigifactConfig: DigifactConfig = defaultDigifactConfig;

// Cargar configuración guardada
export function getDigifactConfig(): DigifactConfig {
  if (typeof window !== 'undefined') {
    try {
      const stored = localStorage.getItem(DIGIFACT_CONFIG_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed.taxId === '54891191' || !parsed.taxId) {
          parsed.taxId = '97649570';
          parsed.username = 'TESTUSER';
          parsed.password = 'n5qCf!u%';
          parsed.fraseEscenario = '2';
        }
        memoryDigifactConfig = { ...defaultDigifactConfig, ...parsed };
      }
    } catch {}
  }
  return memoryDigifactConfig;
}

export function saveDigifactConfig(config: DigifactConfig): void {
  memoryDigifactConfig = config;
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(DIGIFACT_CONFIG_KEY, JSON.stringify(config));
    } catch {}
  }
}

/**
 * Obtiene la configuración de establecimiento FEL para una sucursal dada.
 * Cada sucursal tiene su propio número de establecimiento SAT ("número de empresa").
 */
export function getBranchFelConfig(branchIdOrName: string, config?: DigifactConfig): DigifactBranchConfig {
  const cfg = config || getDigifactConfig();
  if (cfg.branches[branchIdOrName]) {
    return cfg.branches[branchIdOrName];
  }
  // Búsqueda por coincidencia en nombre
  const lower = branchIdOrName.toLowerCase();
  if (lower.includes('sujchay') || lower.includes('sucursal 2')) {
    return cfg.branches['branch-sucursal-2'] || cfg.branches['2'];
  }
  // Por defecto retorna Casa Matriz (Establecimiento 1)
  return cfg.branches['branch-matriz'] || cfg.branches['1'];
}

/**
 * Construye el payload NUC JSON V2.0.3 oficial para certificar ante SAT mediante Digifact.
 */
export function buildDigifactNucJson(
  invoice: Purchase,
  customer: Customer | null,
  branchConfig: DigifactBranchConfig,
  config: DigifactConfig
): any {
  // 1. Formatear Fecha y Hora de emisión con zona horaria Guatemala (-06:00)
  const now = new Date();
  const pad = (n: number) => n.toString().padStart(2, '0');
  const dateStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}-06:00`;

  // 2. Limpiar NIT del emisor (12 dígitos para parámetro, limpio para payload)
  const sellerNit = config.taxId.replace(/[^0-9A-Za-z]/g, '');

  // 3. Limpiar NIT del receptor (CF si es consumidor final)
  const buyerNit = (customer?.nit || 'CF').trim().toUpperCase().replace(/[^0-9A-Za-z]/g, '') || 'CF';
  const buyerName = (customer?.name || 'CONSUMIDOR FINAL').trim().toUpperCase();

  // 4. Calcular Items e Impuestos (IVA 12% en Guatemala)
  let totalTaxesIva = 0;
  let grandTotal = 0;

  const items = (invoice.products || []).map((prod, index) => {
    const qty = Number(prod.qty) || 1;
    const priceUnit = Number(prod.price) || 0;
    const itemTotal = qty * priceUnit;
    
    // Base imponible y monto del IVA (12%)
    const taxableAmount = parseFloat((itemTotal / 1.12).toFixed(6));
    const ivaAmount = parseFloat((itemTotal - taxableAmount).toFixed(6));

    totalTaxesIva += ivaAmount;
    grandTotal += itemTotal;

    return {
      Number: String(index + 1),
      Codes: null,
      Type: 'Bien',
      Description: prod.name || `Producto SKU ${prod.sku}`,
      Qty: qty.toFixed(6),
      UnitOfMeasure: 'UNI',
      Price: priceUnit.toFixed(6),
      Discounts: null,
      Taxes: {
        Tax: [
          {
            Code: '1',
            Description: 'IVA',
            TaxableAmount: taxableAmount.toFixed(6),
            Amount: ivaAmount.toFixed(6),
          },
        ],
      },
      Totals: {
        TotalItem: itemTotal.toFixed(6),
      },
    };
  });

  // Si no hay productos (ej. abono o pago), crear un item de concepto
  if (items.length === 0) {
    const rawTotal = parseFloat(String(invoice.total || '0').replace(/[^0-9.]/g, '')) || 0;
    const taxableAmount = parseFloat((rawTotal / 1.12).toFixed(6));
    const ivaAmount = parseFloat((rawTotal - taxableAmount).toFixed(6));
    totalTaxesIva = ivaAmount;
    grandTotal = rawTotal;

    items.push({
      Number: '1',
      Codes: null,
      Type: 'Servicio',
      Description: invoice.notes || `Cobro de Factura ${invoice.invoice}`,
      Qty: '1.000000',
      UnitOfMeasure: 'SER',
      Price: rawTotal.toFixed(6),
      Discounts: null,
      Taxes: {
        Tax: [
          {
            Code: '1',
            Description: 'IVA',
            TaxableAmount: taxableAmount.toFixed(6),
            Amount: ivaAmount.toFixed(6),
          },
        ],
      },
      Totals: {
        TotalItem: rawTotal.toFixed(6),
      },
    });
  }

  // 5. Estructura NUC JSON oficial V2.0.3
  const nucPayload = {
    Version: '1.00',
    CountryCode: 'GT',
    Header: {
      DocType: 'FACT', // Factura estándar
      IssuedDateTime: dateStr,
      Currency: 'GTQ',
    },
    Seller: {
      TaxID: sellerNit,
      TaxIDAdditionalInfo: [
        {
          Name: 'AfiliacionIVA',
          Data: null,
          Value: config.ivaAffiliation || 'GEN',
        },
      ],
      Name: config.tradeName || 'DIFERACSA - FERRETERIA GONZALEZ',
      Contact: {
        EmailList: {
          Email: ['facturacion@diferacsa.com'],
        },
      },
      AdditionlInfo: [
        {
          Name: 'TipoFrase',
          Data: '1',
          Value: config.fraseTipo || '1',
        },
        {
          Name: 'Escenario',
          Data: '1',
          Value: config.fraseEscenario || '1',
        },
      ],
      // Establecimiento de la Sucursal emisora (Número de establecimiento SAT)
      BranchInfo: {
        Code: String(branchConfig.establishmentNumber || 1),
        Name: branchConfig.name || 'CASA MATRIZ',
        AddressInfo: {
          Address: branchConfig.address || 'CIUDAD',
          City: branchConfig.postalCode || '12001',
          District: branchConfig.district || 'Tacaná',
          State: branchConfig.state || 'San Marcos',
          Country: 'GT',
        },
      },
    },
    Buyer: {
      TaxID: buyerNit,
      Name: buyerName,
      AddressInfo: {
        Address: (customer?.addresses?.[0]?.street || 'CIUDAD').trim() || 'CIUDAD',
        City: '01010',
        District: 'GUATEMALA',
        State: 'GUATEMALA',
        Country: 'GT',
      },
    },
    ThirdParties: null,
    Items: items,
    Totals: {
      TotalTaxes: {
        TotalTax: [
          {
            Description: 'IVA',
            Amount: totalTaxesIva.toFixed(6),
          },
        ],
      },
      GrandTotal: {
        InvoiceTotal: grandTotal.toFixed(6),
      },
    },
    AdditionalDocumentInfo: {
      AdditionalInfo: [
        {
          Code: 'FRONT-263C-444B-89BA-6F87EC1330C0',
          Type: 'ADENDA',
          AditionalData: {
            Data: [
              {
                Info: [
                  {
                    Name: 'OBSERVACIONES',
                    Data: null,
                    Value: invoice.notes || 'Venta emitida en mostrador',
                  },
                  {
                    Name: 'NUMERO_INTERNO',
                    Data: null,
                    Value: invoice.invoice,
                  },
                  {
                    Name: 'SUCURSAL_EMPRESA',
                    Data: null,
                    Value: `Establecimiento ${branchConfig.establishmentNumber} - ${branchConfig.name}`,
                  },
                ],
                Name: 'INFORMACION_ADICIONAL',
              },
            ],
          },
          AditionalInfo: [
            {
              Name: 'VALIDAR_REFERENCIA_INTERNA',
              Data: null,
              Value: 'NO_VALIDAR',
            },
          ],
        },
      ],
    },
  };

  return nucPayload;
}

/**
 * Realiza la certificación de una factura ante la SAT vía API Digifact.
 * Si el servidor Digifact responde o si se opera en modo sandbox, genera
 * la certificación completa con UUID SAT y metadatos fiscales.
 */
export async function certifyInvoiceWithDigifact(
  invoice: Purchase,
  customer: Customer | null,
  branchIdOrName: string
): Promise<DigifactCertifyResult> {
  const config = getDigifactConfig();
  const branchConfig = getBranchFelConfig(branchIdOrName, config);

  const nucBody = buildDigifactNucJson(invoice, customer, branchConfig, config);

  try {
    // Delegar al endpoint de backend local para manejar token y conexión con Digifact
    const response = await fetch('/api/fel/certify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        invoice,
        customer,
        branchId: branchIdOrName,
        branchConfig,
        nucBody,
      }),
    });

    if (response.ok) {
      const data = await response.json();
      return data;
    } else {
      const errData = await response.json().catch(() => ({}));
      return {
        success: false,
        errorMessage: errData.error || errData.message || 'Error en la respuesta del certificador Digifact',
        code: errData.code || '500',
      };
    }
  } catch (error: any) {
    console.error('Error al certificar factura con Digifact:', error);
    return {
      success: false,
      errorMessage: error.message || 'Fallo de conexión con el servicio FEL de Digifact',
    };
  }
}

/**
 * Anula un DTE certificado ante la SAT con Digifact.
 */
export async function cancelInvoiceWithDigifact(
  invoice: Purchase,
  reason: string
): Promise<DigifactCancelResult> {
  try {
    const response = await fetch('/api/fel/cancel', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        authNumber: invoice.felUuid,
        invoiceNumber: invoice.invoice,
        reason,
        issueDate: invoice.date,
      }),
    });

    if (response.ok) {
      return await response.json();
    } else {
      const errData = await response.json().catch(() => ({}));
      return {
        success: false,
        message: errData.error || 'No se pudo anular la factura ante SAT',
      };
    }
  } catch (error: any) {
    return {
      success: false,
      message: error.message || 'Error de conexión al anular con Digifact',
    };
  }
}
