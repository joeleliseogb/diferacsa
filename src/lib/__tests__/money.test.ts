import Decimal from 'decimal.js';
import { describe, expect, it } from 'vitest';
import {
  calculateExactSplitCommission,
  calculateGuatemalaIvaLine,
  round2,
  toDecimal,
} from '@/lib/money';

describe('Precisión financiera ERP (decimal.js)', () => {
  it('elimina el error clásico de punto flotante 0.1 + 0.2', () => {
    const sum = toDecimal('0.1').plus('0.2');
    expect(sum.toFixed(2)).toBe('0.30');
    expect(round2(sum).equals(new Decimal('0.30'))).toBe(true);
  });

  it('calcula exactamente el IVA 12% de Guatemala según NUC-JSON V2.0.3 (base + IVA = total)', () => {
    const line = calculateGuatemalaIvaLine(1, '31.00');
    expect(line.netTotal).toBe('31.000000');
    expect(line.taxableAmount).toBe('27.678571');
    expect(line.ivaAmount).toBe('3.321429');

    const reconstructed = toDecimal(line.taxableAmount).plus(line.ivaAmount);
    expect(reconstructed.toFixed(6)).toBe(line.netTotal);
  });

  it('aplica descuentos de línea y rechaza descuentos mayores al subtotal', () => {
    const line = calculateGuatemalaIvaLine(2, '100.00', '20.00');
    expect(line.grossTotal).toBe('200.000000');
    expect(line.netTotal).toBe('180.000000');

    expect(() => calculateGuatemalaIvaLine(1, '50.00', '60.00')).toThrow();
  });

  it('reparte comisiones 70/30 sin perder ni crear centavos', () => {
    const result = calculateExactSplitCommission('333.33', '3', '70', false);
    expect(result.totalCommission).toBe('10.00');
    expect(result.originatorCommission).toBe('7.00');
    expect(result.closerCommission).toBe('3.00');

    // Caso con decimales impares donde el residuo debe cerrar exactamente al centavo
    const oddResult = calculateExactSplitCommission('101.00', '3', '70', false);
    const sumParts = toDecimal(oddResult.originatorCommission).plus(oddResult.closerCommission);
    expect(sumParts.toFixed(2)).toBe(oddResult.totalCommission);
  });

  it('asigna el 100% de la comisión al originador si es el mismo usuario', () => {
    const result = calculateExactSplitCommission('500.00', '5', '70', true);
    expect(result.totalCommission).toBe('25.00');
    expect(result.originatorCommission).toBe('25.00');
    expect(result.closerCommission).toBe('0.00');
  });
});
