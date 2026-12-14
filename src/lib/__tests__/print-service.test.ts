import { describe, expect, it } from 'vitest';
import type { ReceiptData } from '@/components/printable-receipt';
import {
  buildEscPosReceiptBytes,
  DEFAULT_PRINT_CONFIG,
  PRINT_METHOD_LABELS,
} from '@/lib/print-service';

function makeSampleReceipt(overrides?: Partial<ReceiptData>): ReceiptData {
  return {
    invoiceId: 'FACA-1001',
    paymentMethod: 'Efectivo',
    total: 125.5,
    amountReceived: 150,
    changeAmount: 24.5,
    sellerName: 'Joel Eliseo',
    terminalName: 'Caja 1',
    companyInfo: {
      name: 'Diferacsa - Ferretería González',
      nit: '5489119-1',
      address: 'Tacaná, San Marcos',
      phone: '77703362',
      logoUrl: '',
    },
    customer: {
      id: 'c-1',
      name: 'Consumidor Final',
      nit: 'C/F',
    },
    cart: [
      {
        sku: 'SKU-1',
        name: 'Martillo 16oz',
        qty: 1,
        qtyDelivered: 1,
        price: 85.5,
      },
      {
        sku: 'SKU-2',
        name: 'Clavo 2"',
        qty: 2,
        qtyDelivered: 2,
        price: 20,
      },
    ],
    felData: {
      authNumber: '12345678-ABCD-1234-ABCD-1234567890AB',
      batch: 'FACA',
      serial: '1001',
      establishmentNumber: 1,
    },
    ...overrides,
  };
}

function containsSequence(haystack: Uint8Array, needle: number[]): boolean {
  for (let i = 0; i <= haystack.length - needle.length; i++) {
    let ok = true;
    for (let j = 0; j < needle.length; j++) {
      if (haystack[i + j] !== needle[j]) {
        ok = false;
        break;
      }
    }
    if (ok) return true;
  }
  return false;
}

describe('Motor de Impresión Multi-Modo y ESC/POS (print-service)', () => {
  it('genera ESC/POS 80mm con apertura de gaveta en efectivo, FEL y corte automático', () => {
    const bytes = buildEscPosReceiptBytes(
      makeSampleReceipt(),
      { paperFormat: '80mm', openCashDrawer: true, autoCutPaper: true },
      'Garantia 30 dias',
    );
    const text = new TextDecoder().decode(bytes);

    expect(containsSequence(bytes, [0x1b, 0x40])).toBe(true); // ESC @ init
    expect(containsSequence(bytes, [0x1b, 0x70, 0x00, 0x19, 0xfa])).toBe(true); // RJ11 drawer
    expect(containsSequence(bytes, [0x1d, 0x56, 0x42, 0x00])).toBe(true); // GS V cut
    expect(text).toContain('FACA-1001');
    expect(text).toContain('Q125.50');
    expect(text).toContain('Q150.00');
    expect(text).toContain('Q24.50');
    expect(text).toContain('12345678-ABCD-1234-ABCD-1234567890AB');
    expect(text).toContain('Garantia 30 dias');
  });

  it('omite pulso de gaveta en Crédito y omite corte si autoCutPaper es false (58mm)', () => {
    const bytes = buildEscPosReceiptBytes(makeSampleReceipt({ paymentMethod: 'Crédito' }), {
      paperFormat: '58mm',
      openCashDrawer: true,
      autoCutPaper: false,
    });
    const text = new TextDecoder().decode(bytes);

    expect(containsSequence(bytes, [0x1b, 0x70, 0x00, 0x19, 0xfa])).toBe(false);
    expect(containsSequence(bytes, [0x1d, 0x56, 0x42, 0x00])).toBe(false);
    expect(text).toContain('CREDITO');
    expect(text).toContain('Q125.50');
  });

  it('expone los 3 métodos de impresión y los 4 canales configurables por impresora', () => {
    expect(Object.keys(PRINT_METHOD_LABELS).sort()).toEqual([
      'local_agent',
      'pdf_preview',
      'silent_iframe',
    ]);
    expect(Object.keys(DEFAULT_PRINT_CONFIG.profiles).sort()).toEqual([
      'cash_receipt',
      'delivery_manifest',
      'document_letter',
      'ticket_tpv',
    ]);
  });
});
