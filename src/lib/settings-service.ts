

'use client';

import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from './firebase';
import { type Permission, allPermissions } from "./auth-service";
import { type UserRole } from "./user-service";
import { loadStore, saveStore } from './local-store';

export type CompanyInfo = {
  name: string;
  nit: string;
  address: string;
  phone: string;
  logoUrl?: string;
};

export type Branch = {
  id: number;
  name: string;
  address: string;
  logoUrl?: string;
  code?: string;
  establishmentNumber?: number; // Número de establecimiento SAT ("número de empresa")
  invoiceSeries?: string;       // Serie DTE FEL (ej: FACA, FACB)
  postalCode?: string;          // Código Postal (ej: 12001)
  district?: string;            // Municipio (ej: Tacaná)
  state?: string;               // Departamento (ej: San Marcos)
}

export type PriceTier = {
  id: number;
  name: string;
};

export type PaymentMethod = {
  id: number;
  name: string;
};

export type DocumentSeries = {
  id: number;
  documentType: string;
  branch: string;
  series: string;
  currentNumber: number;
};

export type TerminalType = 
  | 'TPV'
  | 'Caja'
  | 'Caja Maestra'
  | 'Gestion Comercial'
  | 'Gestion de Almacen'
  | 'Picking'
  | 'Administracion'
  | 'Jefe de Sucursal'
  | 'Finanzas'
  | 'Recursos Humanos'
  | 'Taller'
  | 'Director General';

export const allTerminalTypes: TerminalType[] = [
  'TPV',
  'Caja',
  'Caja Maestra',
  'Gestion Comercial',
  'Gestion de Almacen',
  'Picking',
  'Administracion',
  'Jefe de Sucursal',
  'Finanzas',
  'Recursos Humanos',
  'Taller',
  'Director General',
];

export const terminalTypesCanSellDefault: Record<TerminalType, boolean> = {
  'TPV': true,
  'Caja': true,
  'Caja Maestra': true,
  'Gestion Comercial': true,
  'Gestion de Almacen': false,
  'Picking': false,
  'Administracion': false,
  'Jefe de Sucursal': false,
  'Finanzas': false,
  'Recursos Humanos': false,
  'Taller': false,
  'Director General': false,
};

export type PosTerminal = {
  id: number;
  name: string;
  branch: string;
  invoiceSeries: string;
  terminalType?: TerminalType;
  canSell?: boolean;
  description?: string;
};

export type Warehouse = {
  id: number;
  name: string;
  location: string;
  capacity: string;
  manager: string;
  branch: string;
};

export type Tax = {
  id: number;
  name: string;
  rate: number; // Percentage
};

export type ProductFamily = {
  id: number;
  name: string;
};

export type Driver = {
  id: number;
  name: string;
  license: string;
};

export type PosSettings = {
  parkedSalesMode: 'individual' | 'shared';
  parkedSalesResumePolicy?: 'all_sellers' | 'only_author'; // 'all_sellers': todos los vendedores de la sucursal | 'only_author': solo quien la aparcó
  allowTerminalCharging: boolean;
  allowPendingInvoices: boolean;
  allowIndividualItemPriceTierChange: boolean;
  checkoutWorkflow: 'ask' | 'direct_cash' | 'direct_pending';
  printReceiptOnPayment?: boolean;
  receiptPrinterFormat?: 'ticket_80mm' | 'standard_pdf';
};

export type StockControlSettings = {
  allowNegativeStock: boolean;
  negativeStockAuthorizationRole: 'admin_only' | 'manager_and_admin' | 'nobody';
  requireSupervisorPinForOverride: boolean;
  supervisorPin: string;
  allowQuickStockAdjustmentFromPos: boolean;
  allowPurchaseOrderFromPos: boolean;
  allowCustomerReservationFromPos: boolean;
  allowInterBranchTransfersFromPos: boolean;
  interBranchTransferMode: 'auto_reserve_transfer' | 'cross_docking_delivery' | 'manual_approval';
  defaultTransferLeadTimeDays: number;
};

export interface CreditControlSettings {
  defaultPaymentTermDays: number; // Plazo estándar de crédito (ej. 30 días)
  maxOverdueToleranceDays: number; // Días de gracia de mora (0 = estricto, bloqueo inmediato)
  policyOnLimitOrOverdue: 'allow_cash_only' | 'block_all_sales'; // Política al superar límite o vencimiento
  branchLiquidityProtectionEnabled: boolean; // Proteger solvencia: si la sucursal no tiene liquidez, no dar fiado
  branchMinLiquidityRatio: number; // Ratio mínimo de efectivo en caja vs cuentas por cobrar (ej. 0.15 = 15%)
  minScoreForCredit: number; // Puntos mínimos de scoring/buró para calificar a crédito (0-100)
  authorizedRolesToGrantCredit: ('Admin' | 'Gerente General' | 'Gerente de Ventas')[];
}

export interface ReservationControlSettings {
  // APARTADOS (Con stock físico disponible en almacén)
  apartadoMinAdvancePercentage: number; // Porcentaje mínimo de anticipo (ej: 20%)
  apartadoMaxHoldDays: number; // Vigencia máxima en días del apartado (ej: 30 días)
  apartadoAutoReleaseExpiredStock: boolean; // Liberar stock físico a la venta si vence el plazo
  apartadoExpiredAdvancePolicy: 'store_voucher' | 'penalty_keep' | 'cash_refund'; // Destino del anticipo si expira (Vale, Penalización, Devolución)

  // ENCARGOS (Sin stock disponible / Pedido especial a proveedor)
  encargoMinAdvancePercentage: number; // Porcentaje mínimo obligatorio para encargo especial (ej: 50%)
  encargoAutoGeneratePurchaseRequisition: boolean; // Generar solicitud a compras / OC al proveedor automáticamente
  encargoDefaultLeadDays: number; // Días estimados para recepción y entrega al cliente (ej: 7 días)
  encargoCancellationPolicy: 'voucher_only' | 'strict_no_refund'; // Política en caso de cancelación del cliente
}

export interface ReturnExchangeSettings {
  allowReturns: boolean; // Permitir cambios y devoluciones
  maxDaysForReturn: number; // Plazo máximo en días tras la compra (ej: 30 días)
  requireOriginalInvoice: boolean; // Exigir factura original de compra
  refundMethodPolicy: 'choice_at_counter' | 'voucher_only' | 'cash_only'; // Política: Vale de tienda, Efectivo en caja o Elegible en mostrador
  requireSupervisorForCashRefund: boolean; // Si se devuelve efectivo en caja, exigir PIN o autorización de supervisor
  restockFeePercentage: number; // % de cobro por reabastecimiento o depreciación (ej: 0%)
}

export type SharedSaleRule = 'split_70_30' | 'originator_100' | 'closer_100' | 'equal_50_50';
export type CommissionBasis = 'total_sale' | 'gross_margin';

export interface CommissionSettings {
  defaultCommissionRate: number; // Porcentaje estándar de comisión (ej. 1.5%)
  sharedSaleRule: SharedSaleRule; // Reparto: 'split_70_30' (70% asesor originador / 30% cajero cerrador) | 'originator_100' | 'closer_100' | 'equal_50_50'
  commissionBasis: CommissionBasis; // 'total_sale' (Sobre Venta Neta sin IVA) | 'gross_margin' (Sobre Margen Bruto)
  creditSalesCommissionTiming: 'on_payment' | 'on_invoice'; // 'on_payment': comisiona conforme el cliente abona su crédito | 'on_invoice': comisiona al facturar
  bonusIncentiveDefault: number; // Bonificación Incentivo Ley D. 78-89 (Q250.00)
  igssLaborRate: number; // Cuota IGSS laboral retenida al trabajador (4.83%)
  igssPatronalRate: number; // Cuota patronal IGSS + IRTRA + INTECAP (12.67%)
  bono14Rate: number; // Provisión mensual Bono 14 D. 42-92 (8.333% = 1/12)
  aguinaldoRate: number; // Provisión mensual Aguinaldo D. 76-78 (8.333% = 1/12)
  vacationRate: number; // Provisión mensual Vacaciones Art. 130 CT (4.167% = 15/360)
  indemnizacionRate: number; // Provisión mensual Indemnización Art. 82 CT (9.722% = 14/12 * 1/12)
}

export interface LaborBenefitsBreakdown {
  baseSalary: number;
  commissions: number;
  bonusIncentive: number;
  subjectSalary: number; // Salario afecto a IGSS (base + comisiones)
  igssLabor: number; // Retención IGSS Laboral (4.83%)
  netSalary: number; // Sueldo Líquido a Pagar (subjectSalary + bonusIncentive - igssLabor)
  igssPatronal: number; // Cuota Patronal IGSS + IRTRA + INTECAP (12.67%)
  bono14Provision: number; // Provisión Bono 14 mensual (8.33%)
  aguinaldoProvision: number; // Provisión Aguinaldo mensual (8.33%)
  vacationProvision: number; // Provisión Vacaciones mensual (4.17%)
  indemnizacionProvision: number; // Provisión Indemnización mensual (9.72%)
  totalEmployerCost: number; // Costo total para la empresa
}

export function calculateGuatemalaLaborBenefits(
  baseSalary: number,
  commissions: number = 0,
  settings?: Partial<CommissionSettings>
): LaborBenefitsBreakdown {
  const bonusIncentive = settings?.bonusIncentiveDefault ?? 250.00;
  const igssLaborRate = (settings?.igssLaborRate ?? 4.83) / 100;
  const igssPatronalRate = (settings?.igssPatronalRate ?? 12.67) / 100;
  const bono14Rate = (settings?.bono14Rate ?? 8.333) / 100;
  const aguinaldoRate = (settings?.aguinaldoRate ?? 8.333) / 100;
  const vacationRate = (settings?.vacationRate ?? 4.167) / 100;
  const indemnizacionRate = (settings?.indemnizacionRate ?? 9.722) / 100;

  const subjectSalary = Math.max(0, baseSalary + commissions);
  const igssLabor = Number((subjectSalary * igssLaborRate).toFixed(2));
  const netSalary = Number((subjectSalary + bonusIncentive - igssLabor).toFixed(2));
  const igssPatronal = Number((subjectSalary * igssPatronalRate).toFixed(2));
  const bono14Provision = Number((subjectSalary * bono14Rate).toFixed(2));
  const aguinaldoProvision = Number((subjectSalary * aguinaldoRate).toFixed(2));
  const vacationProvision = Number((subjectSalary * vacationRate).toFixed(2));
  const indemnizacionProvision = Number((subjectSalary * indemnizacionRate).toFixed(2));
  const totalEmployerCost = Number((subjectSalary + bonusIncentive + igssPatronal + bono14Provision + aguinaldoProvision + vacationProvision + indemnizacionProvision).toFixed(2));

  return {
    baseSalary,
    commissions,
    bonusIncentive,
    subjectSalary,
    igssLabor,
    netSalary,
    igssPatronal,
    bono14Provision,
    aguinaldoProvision,
    vacationProvision,
    indemnizacionProvision,
    totalEmployerCost,
  };
}

export interface SplitCommissionResult {
  originatorRate: number; // % de la comisión que le toca al originador
  closerRate: number; // % de la comisión que le toca al cerrador
  originatorAmount: number; // Q monto al originador
  closerAmount: number; // Q monto al cerrador
  totalCommission: number;
}

export function calculateSplitCommission(
  saleAmount: number,
  commissionRate: number,
  rule: SharedSaleRule = 'split_70_30',
  isSamePerson: boolean = false
): SplitCommissionResult {
  const totalCommission = Number((saleAmount * (commissionRate / 100)).toFixed(2));
  if (isSamePerson) {
    return {
      originatorRate: 100,
      closerRate: 0,
      originatorAmount: totalCommission,
      closerAmount: 0,
      totalCommission,
    };
  }

  let origPct = 70;
  let closerPct = 30;

  switch (rule) {
    case 'originator_100':
      origPct = 100;
      closerPct = 0;
      break;
    case 'closer_100':
      origPct = 0;
      closerPct = 100;
      break;
    case 'equal_50_50':
      origPct = 50;
      closerPct = 50;
      break;
    case 'split_70_30':
    default:
      origPct = 70;
      closerPct = 30;
      break;
  }

  const originatorAmount = Number((totalCommission * (origPct / 100)).toFixed(2));
  const closerAmount = Number((totalCommission - originatorAmount).toFixed(2));

  return {
    originatorRate: origPct,
    closerRate: closerPct,
    originatorAmount,
    closerAmount,
    totalCommission,
  };
}

export interface Settings {
  companyInfo: CompanyInfo;
  branches: Branch[];
  priceTiers: PriceTier[];
  paymentMethods: PaymentMethod[];
  documentSeries: DocumentSeries[];
  posTerminals: PosTerminal[];
  warehouses: Warehouse[];
  taxes: Tax[];
  productFamilies: ProductFamily[];
  drivers: Driver[];
  posSettings: PosSettings;
  stockSettings?: StockControlSettings;
  creditSettings?: CreditControlSettings;
  reservationSettings?: ReservationControlSettings;
  returnSettings?: ReturnExchangeSettings;
  commissionSettings?: CommissionSettings;
  cashRegisterWorkflow: 'flexible' | 'strict';
  permissionsByRole: Record<UserRole, Permission[]>;
  showDashboardAssistant: boolean;
}

const SETTINGS_DOC_ID = 'main_settings';
const SETTINGS_COLLECTION = 'configuration';

// Definición de permisos por rol
const initialPermissions: Record<UserRole, Permission[]> = {
    'Admin': [...allPermissions],
    'Gerente General': [...allPermissions],
    'Gerente de Ventas': [
        'ver-dashboard', 'ver-reportes', 'usar-asistente-ia',
        'acceder-tpv', 'crear-apartados-encargos', 'cambiar-tarifa-individual-tpv', 'autorizar-venta-sin-stock', 'ajustar-stock-tpv', 'solicitar-traslado-tpv', 'cobro-directo-tpv',
        'ver-clientes', 'crear-clientes', 'editar-clientes', 'autorizar-credito', 'evaluar-buro-credito',
        'ver-pedidos', 'crear-pedidos', 'editar-pedidos', 'ver-presupuestos', 'crear-presupuestos', 'editar-presupuestos',
        'ver-entregas', 'crear-entregas', 'editar-entregas', 'emitir-manifiesto-despacho',
        'acceder-caja', 'cobrar-facturas-pendientes', 'abonar-cuenta-cliente', 'certificar-facturas',
        'configurar-terminal-local',
    ],
    'Gerente de Compras': [
        'ver-dashboard', 'ver-reportes', 'ver-compras', 'crear-compras', 'editar-compras', 'ver-inventario',
        'ver-proveedores', 'crear-proveedores', 'editar-proveedores',
        'configurar-terminal-local',
    ],
    'Gerente de Almacen': [
        'ver-dashboard', 'ver-inventario', 'crear-productos', 'editar-productos', 'realizar-traslados', 'ajustar-stock-tpv',
        'ver-entregas', 'crear-entregas', 'editar-entregas', 'emitir-manifiesto-despacho',
        'acceder-taller', 'crear-reparaciones', 'editar-reparaciones',
        'configurar-terminal-local',
    ],
    'Jefe de Bodega': [
        'ver-inventario', 'editar-productos', 'realizar-traslados', 'ajustar-stock-tpv',
        'ver-entregas', 'crear-entregas', 'editar-entregas', 'emitir-manifiesto-despacho',
        'acceder-taller', 'crear-reparaciones', 'editar-reparaciones',
        'configurar-terminal-local',
    ],
    'Vendedor': [
        'acceder-tpv', 'crear-apartados-encargos', 'solicitar-traslado-tpv',
        'ver-clientes', 'crear-clientes', 'editar-clientes',
        'ver-pedidos', 'crear-pedidos', 'ver-presupuestos', 'crear-presupuestos', 'editar-presupuestos',
        'acceder-taller', 'crear-reparaciones',
        'configurar-terminal-local',
    ],
    'Bodeguero': [
        'ver-inventario', 'realizar-traslados', 'configurar-terminal-local',
    ],
    'Digitador de Compras': [
        'ver-compras', 'crear-compras', 'ver-proveedores', 'crear-proveedores', 'configurar-terminal-local',
    ],
    'Cajero': [
        'acceder-caja', 'cobrar-facturas-pendientes', 'abonar-cuenta-cliente', 'certificar-facturas', 'cierre-caja',
        'ver-clientes', 'acceder-facturacion', 'configurar-terminal-local',
    ],
    'Contable': [
        'ver-dashboard', 'ver-reportes', 'acceder-caja', 'cobrar-facturas-pendientes', 'abonar-cuenta-cliente', 'certificar-facturas', 'cierre-caja',
        'acceder-facturacion', 'anular-facturas', 'ver-compras', 'ver-proveedores', 'ver-clientes', 'configurar-terminal-local',
    ],
    'Rutero': [
        'ver-entregas', 'editar-entregas', 'emitir-manifiesto-despacho', 'configurar-terminal-local',
    ]
};


const initialSettings: Settings = {
  companyInfo: {
    name: "Diferacsa - Ferretería González",
    nit: "5489119-1",
    address: "Tacaná, San Marcos",
    phone: "77703362",
    logoUrl: "",
  },
  branches: [
    { 
      id: 1, 
      name: "Casa Matriz - Ferretería González (Tacaná)", 
      address: "4a Calle 3-15 Zona 1, Tacaná, San Marcos", 
      logoUrl: "",
      code: "MATRIZ",
      establishmentNumber: 1,
      invoiceSeries: "FACA",
      postalCode: "12001",
      district: "Tacaná",
      state: "San Marcos"
    },
    { 
      id: 2, 
      name: "Sucursal 2 (Sujchay)", 
      address: "Aldea Sujchay, Sector Central, Tacaná", 
      logoUrl: "",
      code: "SUCURSAL-2",
      establishmentNumber: 2,
      invoiceSeries: "FACB",
      postalCode: "12001",
      district: "Tacaná",
      state: "San Marcos"
    },
  ],
  priceTiers: [
    { id: 1, name: "Normal" },
    { id: 2, name: "Mayorista" },
    { id: 3, name: "Especial" },
  ],
  paymentMethods: [
    { id: 1, name: "Efectivo" },
    { id: 2, name: "Transferencia Bancaria" },
    { id: 3, name: "Tarjeta de Crédito" },
    { id: 4, name: "Cheque" },
  ],
  documentSeries: [
    { id: 1, documentType: "Factura", branch: "Casa Matriz - Ferretería González (Tacaná)", series: "FACA", currentNumber: 1250 },
    { id: 2, documentType: "Presupuesto", branch: "Casa Matriz - Ferretería González (Tacaná)", series: "PRE-C", currentNumber: 830 },
    { id: 3, documentType: "Nota de Crédito", branch: "Casa Matriz - Ferretería González (Tacaná)", series: "NC-C", currentNumber: 95 },
  ],
  posTerminals: [
    { id: 1, name: "TPV Mostrador 1", branch: "Casa Matriz - Ferretería González (Tacaná)", invoiceSeries: "FACA", terminalType: "TPV", canSell: true, description: "Terminal principal de atención al público y ventas" },
    { id: 2, name: "Caja Principal", branch: "Casa Matriz - Ferretería González (Tacaná)", invoiceSeries: "FACA", terminalType: "Caja", canSell: true, description: "Caja centralizada de cobro y emisión de recibos" },
    { id: 3, name: "Caja Maestra (Tesorería)", branch: "Casa Matriz - Ferretería González (Tacaná)", invoiceSeries: "FACA", terminalType: "Caja Maestra", canSell: true, description: "Arqueo general y cobro de créditos mayores" },
    { id: 4, name: "Gestión Comercial (Presupuestos)", branch: "Casa Matriz - Ferretería González (Tacaná)", invoiceSeries: "FACA", terminalType: "Gestion Comercial", canSell: true, description: "Emisión de cotizaciones y pedidos" },
    { id: 5, name: "Bodega y Despacho (Picking)", branch: "Casa Matriz - Ferretería González (Tacaná)", invoiceSeries: "FACA", terminalType: "Picking", canSell: false, description: "Terminal de preparación de pedidos y carga (no realiza ventas)" },
    { id: 6, name: "Gestión de Almacén", branch: "Casa Matriz - Ferretería González (Tacaná)", invoiceSeries: "FACA", terminalType: "Gestion de Almacen", canSell: false, description: "Recepción de compras y traslados de mercadería" },
    { id: 7, name: "Administración / Finanzas", branch: "Casa Matriz - Ferretería González (Tacaná)", invoiceSeries: "FACA", terminalType: "Administracion", canSell: false, description: "Puesto administrativo y financiero (no realiza ventas de mostrador)" },
    { id: 8, name: "Taller de Servicios", branch: "Casa Matriz - Ferretería González (Tacaná)", invoiceSeries: "FACA", terminalType: "Taller", canSell: false, description: "Recepción de garantías y diagnósticos técnicos" },
    { id: 9, name: "TPV Mostrador Sujchay", branch: "Sucursal 2 (Sujchay)", invoiceSeries: "FACA", terminalType: "TPV", canSell: true, description: "Punto de venta y mostrador en Sujchay" },
    { id: 10, name: "Caja Sujchay", branch: "Sucursal 2 (Sujchay)", invoiceSeries: "FACA", terminalType: "Caja", canSell: true, description: "Caja de cobro en Sujchay" },
  ],
  warehouses: [
    { id: 1, name: "Bodega Principal / Sala de Ventas", location: "Tacaná, San Marcos", capacity: "1500 m²", manager: "Melvin René González", branch: "Casa Matriz - Ferretería González (Tacaná)" },
    { id: 2, name: "Bodega Secundaria / Material Pesado", location: "Tacaná, San Marcos", capacity: "2500 m²", manager: "Seyler González", branch: "Casa Matriz - Ferretería González (Tacaná)" },
    { id: 3, name: "Bodega Sujchay", location: "Sujchay, Tacaná", capacity: "1500 m²", manager: "Seyler González", branch: "Sucursal 2 (Sujchay)" },
  ],
  taxes: [
    { id: 1, name: 'IVA', rate: 12 },
    { id: 2, name: 'Exento', rate: 0 },
  ],
  productFamilies: [
    { id: 1, name: 'FERRETERIA' },
    { id: 2, name: 'CARPINTERIA' },
    { id: 3, name: 'PERFILES' },
    { id: 4, name: 'CONSTRUCCION' },
    { id: 5, name: 'HOGAR' },
    { id: 6, name: 'AUTOMOTRIZ' },
    { id: 7, name: 'ELECTRICIDAD' },
    { id: 8, name: 'PISOS' },
    { id: 9, name: 'REMODELACION' },
    { id: 10, name: 'PINTURA' },
  ],
  drivers: [
    { id: 1, name: 'Pedro Morales', license: 'GU-123456' },
    { id: 2, name: 'Sofia Castillo', license: 'GU-789012' },
    { id: 3, name: 'Externo Express', license: 'N/A' },
  ],
  posSettings: {
    parkedSalesMode: 'shared',
    parkedSalesResumePolicy: 'all_sellers',
    allowTerminalCharging: true,
    allowPendingInvoices: true,
    allowIndividualItemPriceTierChange: true,
    checkoutWorkflow: 'ask',
    printReceiptOnPayment: true,
    receiptPrinterFormat: 'ticket_80mm',
  },
  stockSettings: {
    allowNegativeStock: true,
    negativeStockAuthorizationRole: 'manager_and_admin',
    requireSupervisorPinForOverride: true,
    supervisorPin: '1234',
    allowQuickStockAdjustmentFromPos: true,
    allowPurchaseOrderFromPos: true,
    allowCustomerReservationFromPos: true,
    allowInterBranchTransfersFromPos: true,
    interBranchTransferMode: 'auto_reserve_transfer',
    defaultTransferLeadTimeDays: 1,
  },
  creditSettings: {
    defaultPaymentTermDays: 30,
    maxOverdueToleranceDays: 0,
    policyOnLimitOrOverdue: 'allow_cash_only',
    branchLiquidityProtectionEnabled: true,
    branchMinLiquidityRatio: 0.15,
    minScoreForCredit: 70,
    authorizedRolesToGrantCredit: ['Admin', 'Gerente General', 'Gerente de Ventas'],
  },
  reservationSettings: {
    apartadoMinAdvancePercentage: 20,
    apartadoMaxHoldDays: 30,
    apartadoAutoReleaseExpiredStock: true,
    apartadoExpiredAdvancePolicy: 'store_voucher',
    encargoMinAdvancePercentage: 50,
    encargoAutoGeneratePurchaseRequisition: true,
    encargoDefaultLeadDays: 7,
    encargoCancellationPolicy: 'voucher_only',
  },
  returnSettings: {
    allowReturns: true,
    maxDaysForReturn: 30,
    requireOriginalInvoice: true,
    refundMethodPolicy: 'choice_at_counter',
    requireSupervisorForCashRefund: true,
    restockFeePercentage: 0,
  },
  commissionSettings: {
    defaultCommissionRate: 1.5,
    sharedSaleRule: 'split_70_30',
    commissionBasis: 'total_sale',
    creditSalesCommissionTiming: 'on_payment',
    bonusIncentiveDefault: 250.00,
    igssLaborRate: 4.83,
    igssPatronalRate: 12.67,
    bono14Rate: 8.333,
    aguinaldoRate: 8.333,
    vacationRate: 4.167,
    indemnizacionRate: 9.722,
  },
  cashRegisterWorkflow: 'flexible',
  permissionsByRole: initialPermissions,
  showDashboardAssistant: false,
};

// --- IN-MEMORY DATA STORE ---
const SETTINGS_KEY = 'settings';

function sanitizeSettings(settings: Settings): Settings {
  if (!settings) return JSON.parse(JSON.stringify(initialSettings));
  const hasLegacyMock = settings.branches?.some(b => 
    b.name.includes("Sucursal Central") || b.name.includes("Zona 10")
  ) || settings.warehouses?.some(w => 
    w.name.includes("Almacén Central") || w.name.includes("Fraijanes")
  ) || settings.priceTiers?.some(t => 
    t.name.includes("Tarifa General") || t.name.includes("Tarifa Profesional")
  );

  if (hasLegacyMock || !settings.branches || settings.branches.length === 0 || !settings.priceTiers || settings.priceTiers.length === 0) {
    settings.branches = JSON.parse(JSON.stringify(initialSettings.branches));
    settings.warehouses = JSON.parse(JSON.stringify(initialSettings.warehouses));
    settings.documentSeries = JSON.parse(JSON.stringify(initialSettings.documentSeries));
    settings.posTerminals = JSON.parse(JSON.stringify(initialSettings.posTerminals));
    settings.companyInfo = JSON.parse(JSON.stringify(initialSettings.companyInfo));
    settings.priceTiers = JSON.parse(JSON.stringify(initialSettings.priceTiers));
    settings.productFamilies = JSON.parse(JSON.stringify(initialSettings.productFamilies));
    saveStore(SETTINGS_KEY, settings);
  }

  if (settings.branches && !settings.branches.some(b => b.id === 2 || b.name.includes("Sujchay"))) {
    settings.branches.push({ id: 2, name: "Sucursal 2 (Sujchay)", address: "Sujchay, Tacaná", logoUrl: "" });
    saveStore(SETTINGS_KEY, settings);
  }

  if (settings.warehouses && !settings.warehouses.some(w => w.id === 3 || w.name.includes("Sujchay"))) {
    settings.warehouses.push({ id: 3, name: "Bodega Sujchay", location: "Sujchay, Tacaná", capacity: "1500 m²", manager: "Seyler González", branch: "Sucursal 2 (Sujchay)" });
    saveStore(SETTINGS_KEY, settings);
  }
  if (settings.posSettings) {
    if (settings.posSettings.allowIndividualItemPriceTierChange === undefined) {
      settings.posSettings.allowIndividualItemPriceTierChange = true;
    }
    if (settings.posSettings.allowPendingInvoices === undefined) {
      settings.posSettings.allowPendingInvoices = true;
    }
    if (settings.posSettings.checkoutWorkflow === undefined) {
      settings.posSettings.checkoutWorkflow = 'ask';
    }
    if (settings.posSettings.printReceiptOnPayment === undefined) {
      settings.posSettings.printReceiptOnPayment = true;
    }
    if (!settings.posSettings.receiptPrinterFormat) {
      settings.posSettings.receiptPrinterFormat = 'ticket_80mm';
    }
    if (!settings.posSettings.parkedSalesResumePolicy) {
      settings.posSettings.parkedSalesResumePolicy = 'all_sellers';
    }
  } else {
    settings.posSettings = JSON.parse(JSON.stringify(initialSettings.posSettings));
  }

  // Saneamiento de terminales y destinos de venta
  if (!settings.posTerminals || settings.posTerminals.length <= 2) {
    settings.posTerminals = JSON.parse(JSON.stringify(initialSettings.posTerminals));
  } else {
    settings.posTerminals = settings.posTerminals.map(t => {
      const type: TerminalType = t.terminalType || (t.name.toLowerCase().includes('caja') ? 'Caja' : 'TPV');
      const defaultCanSell = terminalTypesCanSellDefault[type] ?? true;
      return {
        ...t,
        terminalType: type,
        canSell: t.canSell !== undefined ? t.canSell : defaultCanSell,
      };
    });
  }

  if (settings.stockSettings) {
    if (settings.stockSettings.allowNegativeStock === undefined) settings.stockSettings.allowNegativeStock = true;
    if (!settings.stockSettings.negativeStockAuthorizationRole) settings.stockSettings.negativeStockAuthorizationRole = 'manager_and_admin';
    if (settings.stockSettings.requireSupervisorPinForOverride === undefined) settings.stockSettings.requireSupervisorPinForOverride = true;
    if (!settings.stockSettings.supervisorPin) settings.stockSettings.supervisorPin = '1234';
    if (settings.stockSettings.allowQuickStockAdjustmentFromPos === undefined) settings.stockSettings.allowQuickStockAdjustmentFromPos = true;
    if (settings.stockSettings.allowPurchaseOrderFromPos === undefined) settings.stockSettings.allowPurchaseOrderFromPos = true;
    if (settings.stockSettings.allowCustomerReservationFromPos === undefined) settings.stockSettings.allowCustomerReservationFromPos = true;
    if (settings.stockSettings.allowInterBranchTransfersFromPos === undefined) settings.stockSettings.allowInterBranchTransfersFromPos = true;
    if (!settings.stockSettings.interBranchTransferMode) settings.stockSettings.interBranchTransferMode = 'auto_reserve_transfer';
    if (!settings.stockSettings.defaultTransferLeadTimeDays) settings.stockSettings.defaultTransferLeadTimeDays = 1;
  } else {
    settings.stockSettings = JSON.parse(JSON.stringify(initialSettings.stockSettings));
  }

  if (settings.creditSettings) {
    if (settings.creditSettings.defaultPaymentTermDays === undefined) settings.creditSettings.defaultPaymentTermDays = 30;
    if (settings.creditSettings.maxOverdueToleranceDays === undefined) settings.creditSettings.maxOverdueToleranceDays = 0;
    if (!settings.creditSettings.policyOnLimitOrOverdue) settings.creditSettings.policyOnLimitOrOverdue = 'allow_cash_only';
    if (settings.creditSettings.branchLiquidityProtectionEnabled === undefined) settings.creditSettings.branchLiquidityProtectionEnabled = true;
    if (settings.creditSettings.branchMinLiquidityRatio === undefined) settings.creditSettings.branchMinLiquidityRatio = 0.15;
    if (settings.creditSettings.minScoreForCredit === undefined) settings.creditSettings.minScoreForCredit = 70;
    if (!settings.creditSettings.authorizedRolesToGrantCredit) {
      settings.creditSettings.authorizedRolesToGrantCredit = ['Admin', 'Gerente General', 'Gerente de Ventas'];
    }
  } else {
    settings.creditSettings = JSON.parse(JSON.stringify(initialSettings.creditSettings));
  }

  if (settings.reservationSettings) {
    if (settings.reservationSettings.apartadoMinAdvancePercentage === undefined) settings.reservationSettings.apartadoMinAdvancePercentage = 20;
    if (settings.reservationSettings.apartadoMaxHoldDays === undefined) settings.reservationSettings.apartadoMaxHoldDays = 30;
    if (settings.reservationSettings.apartadoAutoReleaseExpiredStock === undefined) settings.reservationSettings.apartadoAutoReleaseExpiredStock = true;
    if (!settings.reservationSettings.apartadoExpiredAdvancePolicy) settings.reservationSettings.apartadoExpiredAdvancePolicy = 'store_voucher';
    if (settings.reservationSettings.encargoMinAdvancePercentage === undefined) settings.reservationSettings.encargoMinAdvancePercentage = 50;
    if (settings.reservationSettings.encargoAutoGeneratePurchaseRequisition === undefined) settings.reservationSettings.encargoAutoGeneratePurchaseRequisition = true;
    if (settings.reservationSettings.encargoDefaultLeadDays === undefined) settings.reservationSettings.encargoDefaultLeadDays = 7;
    if (!settings.reservationSettings.encargoCancellationPolicy) settings.reservationSettings.encargoCancellationPolicy = 'voucher_only';
  } else {
    settings.reservationSettings = JSON.parse(JSON.stringify(initialSettings.reservationSettings));
  }

  if (settings.returnSettings) {
    if (settings.returnSettings.allowReturns === undefined) settings.returnSettings.allowReturns = true;
    if (settings.returnSettings.maxDaysForReturn === undefined) settings.returnSettings.maxDaysForReturn = 30;
    if (settings.returnSettings.requireOriginalInvoice === undefined) settings.returnSettings.requireOriginalInvoice = true;
    if (!settings.returnSettings.refundMethodPolicy) settings.returnSettings.refundMethodPolicy = 'choice_at_counter';
    if (settings.returnSettings.requireSupervisorForCashRefund === undefined) settings.returnSettings.requireSupervisorForCashRefund = true;
    if (settings.returnSettings.restockFeePercentage === undefined) settings.returnSettings.restockFeePercentage = 0;
  } else {
    settings.returnSettings = JSON.parse(JSON.stringify(initialSettings.returnSettings));
  }

  if (settings.commissionSettings) {
    if (settings.commissionSettings.defaultCommissionRate === undefined) settings.commissionSettings.defaultCommissionRate = 1.5;
    if (!settings.commissionSettings.sharedSaleRule) settings.commissionSettings.sharedSaleRule = 'split_70_30';
    if (!settings.commissionSettings.commissionBasis) settings.commissionSettings.commissionBasis = 'total_sale';
    if (!settings.commissionSettings.creditSalesCommissionTiming) settings.commissionSettings.creditSalesCommissionTiming = 'on_payment';
    if (settings.commissionSettings.bonusIncentiveDefault === undefined) settings.commissionSettings.bonusIncentiveDefault = 250.00;
    if (settings.commissionSettings.igssLaborRate === undefined) settings.commissionSettings.igssLaborRate = 4.83;
    if (settings.commissionSettings.igssPatronalRate === undefined) settings.commissionSettings.igssPatronalRate = 12.67;
    if (settings.commissionSettings.bono14Rate === undefined) settings.commissionSettings.bono14Rate = 8.333;
    if (settings.commissionSettings.aguinaldoRate === undefined) settings.commissionSettings.aguinaldoRate = 8.333;
    if (settings.commissionSettings.vacationRate === undefined) settings.commissionSettings.vacationRate = 4.167;
    if (settings.commissionSettings.indemnizacionRate === undefined) settings.commissionSettings.indemnizacionRate = 9.722;
  } else {
    settings.commissionSettings = JSON.parse(JSON.stringify(initialSettings.commissionSettings));
  }

  // Sincronización automática de permisos por rol para nuevos módulos
  if (settings.permissionsByRole) {
    // Garantizar que todos los roles estándar existan en la matriz
    for (const [roleName, defaultList] of Object.entries(initialPermissions)) {
      if (!settings.permissionsByRole[roleName as UserRole]) {
        settings.permissionsByRole[roleName as UserRole] = [...defaultList];
      }
    }

    settings.permissionsByRole['Admin'] = [...allPermissions];
    settings.permissionsByRole['Gerente General'] = [...allPermissions];

    if (settings.permissionsByRole['Gerente de Ventas']) {
      const gvPerms = new Set(settings.permissionsByRole['Gerente de Ventas']);
      gvPerms.add('crear-apartados-encargos');
      gvPerms.add('autorizar-credito');
      gvPerms.add('evaluar-buro-credito');
      gvPerms.add('solicitar-traslado-tpv');
      gvPerms.add('cobrar-facturas-pendientes');
      gvPerms.add('abonar-cuenta-cliente');
      gvPerms.add('certificar-facturas');
      settings.permissionsByRole['Gerente de Ventas'] = Array.from(gvPerms).filter(p => (allPermissions as readonly string[]).includes(p));
    }

    if (settings.permissionsByRole['Cajero']) {
      const cajeroPerms = new Set(settings.permissionsByRole['Cajero']);
      cajeroPerms.add('acceder-caja');
      cajeroPerms.add('cobrar-facturas-pendientes');
      cajeroPerms.add('abonar-cuenta-cliente');
      cajeroPerms.add('certificar-facturas');
      cajeroPerms.add('cierre-caja');
      cajeroPerms.add('ver-clientes');
      cajeroPerms.add('acceder-facturacion');
      cajeroPerms.add('configurar-terminal-local');
      settings.permissionsByRole['Cajero'] = Array.from(cajeroPerms).filter(p => (allPermissions as readonly string[]).includes(p));
    }

    if (settings.permissionsByRole['Vendedor']) {
      const vendedorPerms = new Set(settings.permissionsByRole['Vendedor']);
      vendedorPerms.add('acceder-tpv');
      vendedorPerms.add('crear-apartados-encargos');
      vendedorPerms.add('solicitar-traslado-tpv');
      vendedorPerms.add('configurar-terminal-local');
      vendedorPerms.add('ver-clientes');
      vendedorPerms.add('crear-clientes');
      vendedorPerms.add('editar-clientes');
      settings.permissionsByRole['Vendedor'] = Array.from(vendedorPerms).filter(p => (allPermissions as readonly string[]).includes(p));
    }

    if (settings.permissionsByRole['Contable']) {
      const contablePerms = new Set(settings.permissionsByRole['Contable']);
      contablePerms.add('acceder-caja');
      contablePerms.add('cobrar-facturas-pendientes');
      contablePerms.add('abonar-cuenta-cliente');
      contablePerms.add('certificar-facturas');
      contablePerms.add('cierre-caja');
      contablePerms.add('acceder-facturacion');
      contablePerms.add('anular-facturas');
      settings.permissionsByRole['Contable'] = Array.from(contablePerms).filter(p => (allPermissions as readonly string[]).includes(p));
    }

    if (settings.permissionsByRole['Rutero']) {
      const ruteroPerms = new Set(settings.permissionsByRole['Rutero']);
      ruteroPerms.add('ver-entregas');
      ruteroPerms.add('editar-entregas');
      ruteroPerms.add('emitir-manifiesto-despacho');
      ruteroPerms.add('configurar-terminal-local');
      settings.permissionsByRole['Rutero'] = Array.from(ruteroPerms).filter(p => (allPermissions as readonly string[]).includes(p));
    }

    // Filtrar permisos válidos para los demás roles
    for (const [roleName, pList] of Object.entries(settings.permissionsByRole)) {
      settings.permissionsByRole[roleName as UserRole] = pList.filter(p => (allPermissions as readonly string[]).includes(p));
    }
  } else {
    settings.permissionsByRole = JSON.parse(JSON.stringify(initialPermissions));
  }

  return settings;
}

let memorySettings: Settings = sanitizeSettings(loadStore<Settings>(SETTINGS_KEY, initialSettings));

export async function getSettings(): Promise<Settings> {
    memorySettings = sanitizeSettings(memorySettings);
    return JSON.parse(JSON.stringify(memorySettings));
}

export async function saveSettings(settings: Settings): Promise<void> {
    memorySettings = JSON.parse(JSON.stringify(settings));
    saveStore(SETTINGS_KEY, memorySettings);
}

export async function getCompanyInfo(): Promise<CompanyInfo> {
  const settings = await getSettings();
  return settings.companyInfo;
}

export async function saveCompanyInfo(companyInfo: CompanyInfo): Promise<void> {
  const settings = await getSettings();
  settings.companyInfo = companyInfo;
  await saveSettings(settings);
}

export async function getBranches(): Promise<Branch[]> {
  try {
    if (typeof window !== 'undefined') {
      const res = await fetch('/api/branches');
      if (res.ok) {
        const data = await res.json();
        if (data.items && data.items.length > 0) {
          return data.items.map((b: any) => ({
            id: b.id,
            name: b.name,
            address: b.address || '',
            logoUrl: '',
          }));
        }
      }
    }
  } catch {
    // fallback to stored settings
  }
  const settings = await getSettings();
  return settings.branches;
}

export async function saveBranches(branches: Branch[]): Promise<void> {
  const settings = await getSettings();
  settings.branches = branches;
  await saveSettings(settings);
}

export async function getPriceTiers(): Promise<PriceTier[]> {
  try {
    if (typeof window !== 'undefined') {
      const res = await fetch('/api/price-tiers');
      if (res.ok) {
        const data = await res.json();
        if (data.items && data.items.length > 0) {
          return data.items.map((t: any) => ({
            id: t.id,
            name: t.name,
          }));
        }
      }
    }
  } catch {
    // fallback to stored settings
  }
  const settings = await getSettings();
  return settings.priceTiers;
}

export async function savePriceTiers(priceTiers: PriceTier[]): Promise<void> {
  const settings = await getSettings();
  settings.priceTiers = priceTiers;
  await saveSettings(settings);
}

export async function getPaymentMethods(): Promise<PaymentMethod[]> {
  const settings = await getSettings();
  return settings.paymentMethods;
}

export async function savePaymentMethods(paymentMethods: PaymentMethod[]): Promise<void> {
  const settings = await getSettings();
  settings.paymentMethods = paymentMethods;
  await saveSettings(settings);
}

export async function getDocumentSeries(): Promise<DocumentSeries[]> {
    const settings = await getSettings();
    return settings.documentSeries;
}

export async function saveDocumentSeries(documentSeries: DocumentSeries[]): Promise<void> {
    const settings = await getSettings();
    settings.documentSeries = documentSeries;
    await saveSettings(settings);
}

export async function getPosTerminals(): Promise<PosTerminal[]> {
    const settings = await getSettings();
    return settings.posTerminals;
}

export async function savePosTerminals(posTerminals: PosTerminal[]): Promise<void> {
    const settings = await getSettings();
    settings.posTerminals = posTerminals;
    await saveSettings(settings);
}

export async function getWarehouses(): Promise<Warehouse[]> {
  try {
    if (typeof window !== 'undefined') {
      const res = await fetch('/api/warehouses');
      if (res.ok) {
        const data = await res.json();
        if (data.items && data.items.length > 0) {
          return data.items.map((w: any) => ({
            id: w.id,
            name: w.name,
            location: w.location || 'Tacaná, San Marcos',
            capacity: w.capacity || '2000 m²',
            manager: w.manager || 'Melvin René González',
            branch: w.branch || 'Casa Matriz - Ferretería González (Tacaná)',
          }));
        }
      }
    }
  } catch {
    // fallback to stored settings
  }
  const settings = await getSettings();
  return settings.warehouses;
}

export async function saveWarehouses(warehouses: Warehouse[]): Promise<void> {
    const settings = await getSettings();
    settings.warehouses = warehouses;
    await saveSettings(settings);
}

export async function getTaxes(): Promise<Tax[]> {
  const settings = await getSettings();
  return settings.taxes;
}

export async function saveTaxes(taxes: Tax[]): Promise<void> {
  const settings = await getSettings();
  settings.taxes = taxes;
  await saveSettings(settings);
}

export async function getProductFamilies(): Promise<ProductFamily[]> {
  const settings = await getSettings();
  return settings.productFamilies;
}

export async function saveProductFamilies(productFamilies: ProductFamily[]): Promise<void> {
  const settings = await getSettings();
  settings.productFamilies = productFamilies;
  await saveSettings(settings);
}

export async function getDrivers(): Promise<Driver[]> {
  const settings = await getSettings();
  return settings.drivers;
}

export async function saveDrivers(drivers: Driver[]): Promise<void> {
  const settings = await getSettings();
  settings.drivers = drivers;
  await saveSettings(settings);
}

export async function getPosSettings(): Promise<PosSettings> {
    const settings = await getSettings();
    return settings.posSettings;
}

export async function savePosSettings(posSettings: PosSettings): Promise<void> {
    const settings = await getSettings();
    settings.posSettings = posSettings;
    await saveSettings(settings);
}

export const WORKSTATION_BINDING_KEY = 'diferacsa_workstation_binding_v1';

export interface WorkstationBinding {
  deviceId: string;
  deviceName: string;
  terminalId: string | null;
  assignedAt?: string;
  assignedBy?: string;
}

export function getWorkstationBinding(): WorkstationBinding {
  if (typeof window === 'undefined') {
    return {
      deviceId: 'server-mock',
      deviceName: 'Equipo Servidor',
      terminalId: '1',
    };
  }
  try {
    const raw = localStorage.getItem(WORKSTATION_BINDING_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return parsed;
      }
    }
  } catch (err) {
    console.error("Error reading workstation binding:", err);
  }

  // Generar ID único para este dispositivo físico / navegador
  const newDeviceId = 'DEV-' + Math.random().toString(36).substring(2, 8).toUpperCase();
  const defaultBinding: WorkstationBinding = {
    deviceId: newDeviceId,
    deviceName: `Puesto Local (${newDeviceId})`,
    terminalId: '1', // Terminal 1 predeterminada para estaciones
  };
  try {
    localStorage.setItem(WORKSTATION_BINDING_KEY, JSON.stringify(defaultBinding));
  } catch (e) {}
  return defaultBinding;
}

export function setWorkstationBinding(binding: Partial<WorkstationBinding>): WorkstationBinding {
  const current = getWorkstationBinding();
  const updated: WorkstationBinding = {
    ...current,
    ...binding,
    assignedAt: new Date().toISOString(),
  };
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(WORKSTATION_BINDING_KEY, JSON.stringify(updated));
      window.dispatchEvent(new CustomEvent('diferacsa:workstation-changed', { detail: updated }));
    } catch (e) {
      console.error("Error saving workstation binding:", e);
    }
  }
  return updated;
}

export function clearWorkstationBinding(): WorkstationBinding {
  const current = getWorkstationBinding();
  const cleared: WorkstationBinding = {
    ...current,
    terminalId: null,
    assignedAt: undefined,
    assignedBy: undefined,
  };
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(WORKSTATION_BINDING_KEY, JSON.stringify(cleared));
      window.dispatchEvent(new CustomEvent('diferacsa:workstation-changed', { detail: cleared }));
    } catch (e) {}
  }
  return cleared;
}
