import Decimal from 'decimal.js';

// Configuración financiera global: precisión alta y redondeo bancario estándar (ROUND_HALF_UP)
Decimal.set({ precision: 20, rounding: Decimal.ROUND_HALF_UP });

export type NumericInput = number | string | Decimal;

export const GUATEMALA_IVA_RATE = new Decimal('0.12');
export const GUATEMALA_IVA_DIVISOR = new Decimal('1.12');

export function toDecimal(value: NumericInput): Decimal {
  if (value instanceof Decimal) return value;
  const cleaned = typeof value === 'string' ? value.trim() : value;
  const result = new Decimal(cleaned === '' ? 0 : cleaned);
  if (!result.isFinite()) {
    throw new Error(`Valor numérico inválido para operación financiera: ${String(value)}`);
  }
  return result;
}

export function round2(value: NumericInput): Decimal {
  return toDecimal(value).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
}

export function round6(value: NumericInput): Decimal {
  return toDecimal(value).toDecimalPlaces(6, Decimal.ROUND_HALF_UP);
}

export interface LineItemTaxResult {
  grossTotal: string; // 6 decimales para NUC-JSON V2.0.3
  discount: string; // 6 decimales
  netTotal: string; // TotalItem (con IVA incluido)
  taxableAmount: string; // Base imponible sin IVA (6 decimales)
  ivaAmount: string; // Monto IVA 12% (6 decimales)
}

/**
 * Calcula montos exactos de una línea de factura SAT Guatemala (IVA 12% incluido en precio)
 * con 6 decimales exactos según NUC-JSON V2.0.3, garantizando:
 * taxableAmount + ivaAmount === netTotal sin deriva de punto flotante.
 */
export function calculateGuatemalaIvaLine(
  qtyInput: NumericInput,
  unitPriceInput: NumericInput,
  discountInput: NumericInput = 0,
): LineItemTaxResult {
  const qty = toDecimal(qtyInput);
  const unitPrice = toDecimal(unitPriceInput);
  const discount = toDecimal(discountInput);

  if (qty.isNegative() || unitPrice.isNegative() || discount.isNegative()) {
    throw new Error('Cantidad, precio unitario y descuento no pueden ser negativos');
  }

  const gross = round6(qty.times(unitPrice));
  const net = round6(gross.minus(discount));

  if (net.isNegative()) {
    throw new Error('El descuento no puede superar el subtotal de la línea');
  }

  const taxable = round6(net.dividedBy(GUATEMALA_IVA_DIVISOR));
  const iva = round6(net.minus(taxable));

  return {
    grossTotal: gross.toFixed(6),
    discount: round6(discount).toFixed(6),
    netTotal: net.toFixed(6),
    taxableAmount: taxable.toFixed(6),
    ivaAmount: iva.toFixed(6),
  };
}

export interface SplitCommissionResult {
  totalCommission: string;
  originatorCommission: string;
  closerCommission: string;
}

/**
 * Calcula la comisión exacta y su reparto (ej. 70/30) garantizando que la suma de ambas
 * partes sea exactamente igual al total de comisión al centavo (cero centavos perdidos).
 */
export function calculateExactSplitCommission(
  saleAmountInput: NumericInput,
  commissionRatePercentInput: NumericInput,
  originatorSharePercentInput: NumericInput,
  isSamePerson: boolean,
): SplitCommissionResult {
  const saleAmount = toDecimal(saleAmountInput);
  const rate = toDecimal(commissionRatePercentInput).dividedBy(100);
  const totalCommission = round2(saleAmount.times(rate));

  if (isSamePerson) {
    return {
      totalCommission: totalCommission.toFixed(2),
      originatorCommission: totalCommission.toFixed(2),
      closerCommission: '0.00',
    };
  }

  const share = toDecimal(originatorSharePercentInput).dividedBy(100);
  const originatorCommission = round2(totalCommission.times(share));
  const closerCommission = round2(totalCommission.minus(originatorCommission));

  return {
    totalCommission: totalCommission.toFixed(2),
    originatorCommission: originatorCommission.toFixed(2),
    closerCommission: closerCommission.toFixed(2),
  };
}
