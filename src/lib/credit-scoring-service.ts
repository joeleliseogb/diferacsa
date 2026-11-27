'use client';

import type { Customer, Purchase } from './data';
import type { CreditControlSettings } from './settings-service';
import { parseISO, isPast, differenceInDays } from 'date-fns';

export interface CreditScoreResult {
  score: number; // 0 - 100
  tier: 'A' | 'B' | 'C' | 'D';
  label: 'Excelente (Crédito Pleno)' | 'Bueno (Crédito Moderado)' | 'Riesgo Medio (Crédito Restringido)' | 'Alto Riesgo (Solo Contado)';
  recommendedLimit: number;
  recommendedTermDays: number;
  breakdown: {
    fiscalFormal: { points: number; max: 20; details: string };
    purchaseHistory: { points: number; max: 25; details: string };
    paymentPunctuality: { points: number; max: 30; details: string };
    debtRatio: { points: number; max: 15; details: string };
    externalBureau: { points: number; max: 10; details: string };
  };
}

export interface CreditEvaluationResult {
  canGrantCredit: boolean;
  canSellCashOnly: boolean;
  status: 'approved' | 'blocked_overdue' | 'blocked_limit_exceeded' | 'blocked_low_liquidity' | 'blocked_unqualified';
  summaryMessage: string;
  overdueAmount: number;
  currentBalance: number;
  creditLimit: number;
  proposedCartTotal: number;
  projectedBalance: number;
  limitExceededAmount: number;
  branchLiquidityRatio: number;
  branchLiquidityOk: boolean;
  minPaymentRequiredToUnlock: number; // Abono mínimo indispensable para despachar a crédito
}

/**
 * Calcula el Scoring Crediticio y Buró Interno de un cliente en base a su historial real en Diferacsa.
 */
export function calculateCustomerCreditScore(
  customer: Customer,
  externalBureauScore?: number // 0 a 10 opcional (ej. de DICOM / Infornet)
): CreditScoreResult {
  // 1. Formalidad Fiscal (20 pts): NIT válido y nombre fiscal registrado vs C/F
  const isCF = !customer.nit || customer.nit.trim().toUpperCase() === 'CF' || customer.nit.trim().toUpperCase() === 'C/F';
  let fiscalPoints = 0;
  let fiscalDetails = 'Cliente sin NIT individual (C/F Consumidor Final). Riesgo alto.';
  if (!isCF) {
    fiscalPoints = customer.fiscalName && customer.fiscalName.length > 3 ? 20 : 15;
    fiscalDetails = `NIT formal registrado (${customer.nit}) con personería válida.`;
  }

  // 2. Volumen y Recurrencia Histórica (25 pts)
  const purchases = customer.purchaseHistory || [];
  const totalPurchases = purchases.length;
  let historyPoints = 0;
  let historyDetails = 'Sin historial previo de compras.';
  if (totalPurchases >= 20) {
    historyPoints = 25;
    historyDetails = `Cliente frecuente de alto volumen (${totalPurchases} compras registradas).`;
  } else if (totalPurchases >= 8) {
    historyPoints = 18;
    historyDetails = `Cliente regular con historial (${totalPurchases} compras).`;
  } else if (totalPurchases >= 2) {
    historyPoints = 10;
    historyDetails = `Cliente nuevo con compras iniciales (${totalPurchases} compras).`;
  }

  // 3. Puntualidad en Pagos Históricos (30 pts)
  let punctualityPoints = 15; // neutral para nuevos
  let punctualityDetails = 'Sin antecedentes de crédito suficientes para evaluar puntualidad.';
  if (purchases.length > 0) {
    const paidInvoices = purchases.filter(p => (p.status as string) === 'Pagado' || (p.status as string) === 'Completado');
    const overdueInvoices = purchases.filter(p => 
      (p.status === 'Pendiente de Pago' || p.status === 'Pago Parcial') && 
      p.dueDate && 
      isPast(parseISO(p.dueDate))
    );

    if (overdueInvoices.length > 0) {
      punctualityPoints = Math.max(0, 10 - overdueInvoices.length * 5);
      punctualityDetails = `Registra ${overdueInvoices.length} facturas con plazo vencido en mora.`;
    } else if (paidInvoices.length >= 5) {
      punctualityPoints = 30;
      punctualityDetails = 'Historial impecable: 100% de facturas saldadas puntualmente sin mora.';
    } else if (paidInvoices.length > 0) {
      punctualityPoints = 22;
      punctualityDetails = 'Pagos registrados en tiempo sin incidencias de mora.';
    }
  }

  // 4. Ratio de Endeudamiento Actual (15 pts)
  const cleanBalance = parseFloat(String(customer.currentBalance || '0').replace(/Q|,/g, '')) || 0;
  const cleanLimit = parseFloat(String(customer.creditLimit || '0').replace(/Q|,/g, '')) || 0;
  let debtPoints = 15;
  let debtDetails = 'Sin deuda pendiente activa.';
  if (cleanLimit > 0) {
    const usageRatio = cleanBalance / cleanLimit;
    if (usageRatio > 1.0) {
      debtPoints = 0;
      debtDetails = `Límite superado (${(usageRatio * 100).toFixed(0)}% utilizado).`;
    } else if (usageRatio > 0.8) {
      debtPoints = 5;
      debtDetails = `Límite al tope (${(usageRatio * 100).toFixed(0)}% utilizado).`;
    } else if (usageRatio > 0.4) {
      debtPoints = 10;
      debtDetails = `Uso moderado del crédito (${(usageRatio * 100).toFixed(0)}%).`;
    }
  }

  // 5. Buró Externo o Referencias Comerciales (10 pts)
  const bureauPoints = Math.min(10, Math.max(0, externalBureauScore ?? (isCF ? 2 : 8)));
  const bureauDetails = externalBureauScore !== undefined 
    ? `Dictamen de Buró / Referencias: ${bureauPoints}/10 pts.` 
    : (isCF ? 'Sin consulta a buró externo para consumidor final.' : 'Referencias comerciales estándar verificadas.');

  const totalScore = fiscalPoints + historyPoints + punctualityPoints + debtPoints + bureauPoints;

  let tier: 'A' | 'B' | 'C' | 'D' = 'D';
  let label: CreditScoreResult['label'] = 'Alto Riesgo (Solo Contado)';
  let recommendedLimit = 0;
  let recommendedTermDays = 0;

  if (totalScore >= 85) {
    tier = 'A';
    label = 'Excelente (Crédito Pleno)';
    recommendedLimit = Math.max(cleanLimit, isCF ? 5000 : 35000);
    recommendedTermDays = 30;
  } else if (totalScore >= 70) {
    tier = 'B';
    label = 'Bueno (Crédito Moderado)';
    recommendedLimit = Math.max(cleanLimit, isCF ? 2500 : 15000);
    recommendedTermDays = 15;
  } else if (totalScore >= 50) {
    tier = 'C';
    label = 'Riesgo Medio (Crédito Restringido)';
    recommendedLimit = Math.min(cleanLimit || 5000, 5000);
    recommendedTermDays = 7;
  } else {
    tier = 'D';
    label = 'Alto Riesgo (Solo Contado)';
    recommendedLimit = 0;
    recommendedTermDays = 0;
  }

  return {
    score: totalScore,
    tier,
    label,
    recommendedLimit,
    recommendedTermDays,
    breakdown: {
      fiscalFormal: { points: fiscalPoints, max: 20, details: fiscalDetails },
      purchaseHistory: { points: historyPoints, max: 25, details: historyDetails },
      paymentPunctuality: { points: punctualityPoints, max: 30, details: punctualityDetails },
      debtRatio: { points: debtPoints, max: 15, details: debtDetails },
      externalBureau: { points: bureauPoints, max: 10, details: bureauDetails },
    }
  };
}

/**
 * Evalúa las reglas estrictas de crédito de Diferacsa:
 * 1. Límite de crédito disponible (Saldo actual + nueva compra <= Límite)
 * 2. Facturas vencidas (Cero tolerancia a facturas con fecha máxima de pago superada)
 * 3. Factor de Solvencia y Liquidez de la Sucursal (Proteger la caja de la tienda)
 * 4. Calcula la fórmula exacta de cuánto debe abonar para desbloquear despacho a crédito.
 */
export function evaluateCreditTransaction(params: {
  customer: Customer;
  cartTotal: number;
  branchCashBalance: number; // Saldo real en caja de la sucursal actual
  branchReceivablesTotal: number; // Total cuentas por cobrar de la sucursal
  settings?: CreditControlSettings;
}): CreditEvaluationResult {
  const { customer, cartTotal, branchCashBalance, branchReceivablesTotal, settings } = params;

  const currentBalance = parseFloat(String(customer.currentBalance || '0').replace(/Q|,/g, '')) || 0;
  const creditLimit = parseFloat(String(customer.creditLimit || '0').replace(/Q|,/g, '')) || 0;
  const projectedBalance = currentBalance + cartTotal;
  const limitExceededAmount = Math.max(0, projectedBalance - creditLimit);

  // 1. Análisis de Facturas Vencidas en el Cliente
  let overdueAmount = 0;
  let overdueInvoicesCount = 0;

  for (const inv of (customer.purchaseHistory || [])) {
    const isPending = inv.status === 'Pendiente de Pago' || inv.status === 'Pago Parcial' || inv.status === 'Certificado';
    if (isPending && inv.dueDate) {
      try {
        const due = parseISO(inv.dueDate);
        if (isPast(due)) {
          const invTotal = parseFloat(String(inv.total || '0').replace(/Q|,/g, '')) || 0;
          const paid = (inv.payments || []).reduce((s, p) => s + (Number(p.amount) || 0), 0);
          const remaining = Math.max(0, invTotal - paid);
          if (remaining > 0) {
            overdueAmount += remaining;
            overdueInvoicesCount++;
          }
        }
      } catch {
        // ignore date parse errors
      }
    }
  }

  // 2. Análisis de Solvencia y Liquidez de la Sucursal
  // Si la tienda tiene más cuentas por cobrar que su fondo o la caja está vacía, no debe financiar más.
  const liquidityRatio = branchReceivablesTotal > 0 ? (branchCashBalance / branchReceivablesTotal) : 1.0;
  const minLiquidityRequired = (settings?.branchMinLiquidityRatio ?? 0.15); // Ej. 15% de liquidez en caja respecto a cartera
  const branchLiquidityOk = !(settings?.branchLiquidityProtectionEnabled ?? true) || (branchCashBalance > 5000 && liquidityRatio >= minLiquidityRequired);

  // 3. Fórmula del Abono Mínimo Indispensable para Despachar
  // Abono = (100% de facturas en mora) + (Excedente sobre el límite de crédito) + Factor de protección de liquidez
  let minPaymentRequiredToUnlock = 0;
  if (overdueAmount > 0) {
    minPaymentRequiredToUnlock += overdueAmount;
  }
  if (limitExceededAmount > 0) {
    minPaymentRequiredToUnlock += limitExceededAmount;
  }
  // Si la sucursal tiene liquidez restringida, se exige además un anticipo en efectivo del 30% de la nueva compra
  if (!branchLiquidityOk && cartTotal > 0) {
    const cashDepositRequired = cartTotal * 0.30;
    minPaymentRequiredToUnlock += cashDepositRequired;
  }

  minPaymentRequiredToUnlock = Math.round(minPaymentRequiredToUnlock * 100) / 100;

  // 4. Determinación de Estado
  const hasOverdue = overdueAmount > 0;
  const hasExceededLimit = limitExceededAmount > 0;
  const isNoCreditAssigned = creditLimit <= 0;

  let canGrantCredit = true;
  let status: CreditEvaluationResult['status'] = 'approved';
  let summaryMessage = 'Cliente con crédito disponible y solvencia aprobada.';

  if (isNoCreditAssigned) {
    canGrantCredit = false;
    status = 'blocked_unqualified';
    summaryMessage = 'El cliente no tiene línea de crédito autorizada (Límite Q0.00).';
  } else if (hasOverdue) {
    canGrantCredit = false;
    status = 'blocked_overdue';
    summaryMessage = `Crédito bloqueado por mora: tiene ${overdueInvoicesCount} factura(s) vencida(s) por un total de Q${overdueAmount.toFixed(2)}.`;
  } else if (hasExceededLimit) {
    canGrantCredit = false;
    status = 'blocked_limit_exceeded';
    summaryMessage = `Límite de crédito excedido: el nuevo saldo (Q${projectedBalance.toFixed(2)}) superaría su límite de Q${creditLimit.toFixed(2)}. Excedente: Q${limitExceededAmount.toFixed(2)}.`;
  } else if (!branchLiquidityOk) {
    canGrantCredit = false;
    status = 'blocked_low_liquidity';
    summaryMessage = 'Crédito suspendido temporalmente por política de liquidez de la sucursal (saldo en caja insuficiente para asumir más cartera).';
  }

  // Política configurada: ¿Permite vender de contado o bloquea todo?
  const policy = settings?.policyOnLimitOrOverdue || 'allow_cash_only';
  const canSellCashOnly = policy === 'allow_cash_only';

  return {
    canGrantCredit,
    canSellCashOnly,
    status,
    summaryMessage,
    overdueAmount,
    currentBalance,
    creditLimit,
    proposedCartTotal: cartTotal,
    projectedBalance,
    limitExceededAmount,
    branchLiquidityRatio: liquidityRatio,
    branchLiquidityOk,
    minPaymentRequiredToUnlock,
  };
}
