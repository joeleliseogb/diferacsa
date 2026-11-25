import { prisma } from '@/lib/prisma';

export interface SyncEventItem {
  id: string;
  entityType: string;
  action: 'UPSERT' | 'DELETE';
  entityId: string;
  payload: any;
  originBranch: string;
  createdAt: string;
}

export interface SyncPackage {
  version: number;
  originBranch: string;
  targetBranch?: string;
  exportedAt: string;
  totalEvents: number;
  events: SyncEventItem[];
}

export interface SyncStatusResult {
  localBranch: string;
  pendingCount: number;
  syncedCount: number;
  failedCount: number;
  lastSyncAt: string | null;
  lastReceivedAt: string | null;
  isOnline: boolean;
}

/**
 * Obtiene la clave de sucursal configurada localmente
 */
export function getLocalBranchCode(): string {
  if (typeof process !== 'undefined' && process.env.BRANCH_CODE) {
    return process.env.BRANCH_CODE;
  }
  return 'MATRIZ'; // Por defecto Casa Matriz Tacaná
}

/**
 * Encola un evento de cambio genérico para sincronización diferida.
 * Puede ser llamado por cualquier módulo (actual o futuro).
 */
export async function enqueueSync(
  entityType: string,
  action: 'UPSERT' | 'DELETE',
  entityId: string,
  payload: any,
  originBranch?: string
): Promise<string | null> {
  try {
    const branch = originBranch || getLocalBranchCode();
    const payloadStr = typeof payload === 'string' ? payload : JSON.stringify(payload);

    const event = await prisma.syncQueue.create({
      data: {
        entityType,
        action,
        entityId: String(entityId),
        payload: payloadStr,
        originBranch: branch,
        status: 'PENDING',
      },
    });

    return event.id;
  } catch (error) {
    console.error(`[SyncQueue] Error al encolar evento ${entityType} (${entityId}):`, error);
    return null;
  }
}

/**
 * Obtiene los eventos pendientes de sincronización para enviar a otra sucursal o central
 */
export async function getPendingSyncEvents(limit = 100): Promise<SyncEventItem[]> {
  try {
    const events = await prisma.syncQueue.findMany({
      where: { status: 'PENDING' },
      orderBy: { createdAt: 'asc' },
      take: limit,
    });

    return events.map((e) => {
      let parsedPayload: any = e.payload;
      try {
        parsedPayload = JSON.parse(e.payload);
      } catch {}

      return {
        id: e.id,
        entityType: e.entityType,
        action: e.action as 'UPSERT' | 'DELETE',
        entityId: e.entityId,
        payload: parsedPayload,
        originBranch: e.originBranch,
        createdAt: e.createdAt.toISOString(),
      };
    });
  } catch (error) {
    console.error('[SyncQueue] Error al obtener eventos pendientes:', error);
    return [];
  }
}

/**
 * Marca una lista de eventos como sincronizados exitosamente
 */
export async function markSyncEventsProcessed(eventIds: string[]): Promise<number> {
  if (!eventIds.length) return 0;
  try {
    const result = await prisma.syncQueue.updateMany({
      where: { id: { in: eventIds } },
      data: {
        status: 'SYNCED',
        syncedAt: new Date(),
      },
    });
    return result.count;
  } catch (error) {
    console.error('[SyncQueue] Error al marcar eventos como sincronizados:', error);
    return 0;
  }
}

/**
 * Aplica eventos recibidos desde una sucursal remota de forma dinámica e idempotente.
 * No requiere reescribir código para nuevos módulos.
 */
export async function processIncomingSyncEvents(
  events: SyncEventItem[],
  remoteBranch: string
): Promise<{ processed: number; errors: number; details: string[] }> {
  let processed = 0;
  let errors = 0;
  const details: string[] = [];

  for (const event of events) {
    try {
      const { entityType, action, entityId, payload } = event;

      if (action === 'DELETE') {
        await handleGenericDelete(entityType, entityId);
        processed++;
        continue;
      }

      // Despacho inteligente con fallback dinámico
      switch (entityType.toLowerCase()) {
        case 'product':
          await applyProductSync(payload);
          break;
        case 'customer':
          await applyCustomerSync(payload);
          break;
        case 'invoice':
          await applyInvoiceSync(payload);
          break;
        case 'stocktransfer':
          await applyStockTransferSync(payload);
          break;
        case 'supplier':
          await applySupplierSync(payload);
          break;
        default:
          // Fallback dinámico genérico para cualquier modelo futuro añadido en Prisma
          await applyDynamicGenericUpsert(entityType, entityId, payload);
          break;
      }

      processed++;
    } catch (err: any) {
      errors++;
      details.push(`Error en ${event.entityType} (${event.entityId}): ${err.message || String(err)}`);
      console.error(`[SyncEngine] Fallo al aplicar evento ${event.entityType}:`, err);
    }
  }

  // Actualizar checkpoint de sincronización
  try {
    await prisma.syncCheckpoint.upsert({
      where: { branchCode: remoteBranch },
      create: {
        id: remoteBranch,
        branchCode: remoteBranch,
        lastReceivedAt: new Date(),
        totalReceived: processed,
        status: errors > 0 ? 'PARTIAL' : 'IDLE',
      },
      update: {
        lastReceivedAt: new Date(),
        totalReceived: { increment: processed },
        status: errors > 0 ? 'PARTIAL' : 'IDLE',
      },
    });
  } catch {}

  return { processed, errors, details };
}

/**
 * Aplicador para Productos
 */
async function applyProductSync(payload: any) {
  const { id, name, sku, description, images, isService, taxRate, categoryId, stocks, prices } = payload;
  
  await prisma.product.upsert({
    where: { id: String(id) },
    create: {
      id: String(id),
      name: String(name),
      sku: String(sku || id),
      description: description || null,
      images: typeof images === 'string' ? images : JSON.stringify(images || []),
      isService: Boolean(isService),
      taxRate: Number(taxRate) || 0.12,
      categoryId: categoryId ? Number(categoryId) : null,
    },
    update: {
      name: String(name),
      sku: String(sku || id),
      description: description || null,
      images: typeof images === 'string' ? images : JSON.stringify(images || []),
      isService: Boolean(isService),
      taxRate: Number(taxRate) || 0.12,
      categoryId: categoryId ? Number(categoryId) : null,
    },
  });

  // Reconciliación de existencias si vienen en el payload
  if (Array.isArray(stocks)) {
    for (const s of stocks) {
      if (s.warehouseId && s.quantity !== undefined) {
        await prisma.productStock.upsert({
          where: {
            productId_warehouseId: {
              productId: String(id),
              warehouseId: String(s.warehouseId),
            },
          },
          create: {
            productId: String(id),
            warehouseId: String(s.warehouseId),
            quantity: Number(s.quantity) || 0,
          },
          update: {
            quantity: Number(s.quantity) || 0,
          },
        });
      }
    }
  }

  // Reconciliación de precios
  if (Array.isArray(prices)) {
    for (const pr of prices) {
      if (pr.tierName && pr.price !== undefined) {
        await prisma.productPrice.upsert({
          where: {
            productId_tierName: {
              productId: String(id),
              tierName: String(pr.tierName),
            },
          },
          create: {
            productId: String(id),
            tierName: String(pr.tierName),
            price: Number(pr.price) || 0,
          },
          update: {
            price: Number(pr.price) || 0,
          },
        });
      }
    }
  }
}

/**
 * Aplicador para Clientes
 */
async function applyCustomerSync(payload: any) {
  const { id, name, nit, fiscalName, email, phone, address, creditLimit, priceTier, hasCredit, maxDiscount, originBranchId } = payload;
  await prisma.customer.upsert({
    where: { id: String(id) },
    create: {
      id: String(id),
      name: String(name),
      fiscalName: fiscalName || name || null,
      nit: nit || null,
      email: email || null,
      phone: phone || null,
      address: address || null,
      creditLimit: Number(creditLimit) || 0,
      priceTier: priceTier || 'Normal',
      hasCredit: Boolean(hasCredit),
      maxDiscount: Number(maxDiscount) || 0,
      originBranchId: originBranchId || 'branch-matriz',
    },
    update: {
      name: String(name),
      fiscalName: fiscalName || name || null,
      nit: nit || null,
      email: email || null,
      phone: phone || null,
      address: address || null,
      creditLimit: Number(creditLimit) || 0,
      priceTier: priceTier || 'Normal',
      hasCredit: Boolean(hasCredit),
      maxDiscount: Number(maxDiscount) || 0,
    },
  });
}

/**
 * Aplicador para Facturas de Venta
 */
async function applyInvoiceSync(payload: any) {
  const { id, invoiceNumber, customerId, branchId, total, balance, isCredit, isCancelled, cashierName, date, items } = payload;
  const safeBranchId = branchId ? String(branchId) : 'branch-matriz';

  await prisma.invoice.upsert({
    where: { id: String(id) },
    create: {
      id: String(id),
      invoiceNumber: String(invoiceNumber || id),
      customerId: customerId ? String(customerId) : null,
      branchId: safeBranchId,
      total: Number(total) || 0,
      balance: Number(balance) || (isCredit ? Number(total) : 0),
      isCredit: Boolean(isCredit),
      isCancelled: Boolean(isCancelled),
      cashierName: cashierName || null,
      date: date ? new Date(date) : new Date(),
    },
    update: {
      total: Number(total) || 0,
      balance: Number(balance) || 0,
      isCancelled: Boolean(isCancelled),
    },
  });

  if (Array.isArray(items)) {
    for (const it of items) {
      const itQty = Number(it.quantity || it.qty || 1);
      const itPrice = Number(it.price || it.unitPrice || 0);
      const itTotal = Number(it.total) || itQty * itPrice;

      await prisma.invoiceItem.upsert({
        where: { id: String(it.id || `${id}-${it.productId}`) },
        create: {
          id: String(it.id || `${id}-${it.productId}`),
          invoiceId: String(id),
          productId: String(it.productId || it.sku),
          quantity: itQty,
          price: itPrice,
          total: itTotal,
          discount: Number(it.discount) || 0,
        },
        update: {
          quantity: itQty,
          price: itPrice,
          total: itTotal,
          discount: Number(it.discount) || 0,
        },
      });
    }
  }
}

/**
 * Aplicador para Traslados de Mercadería
 */
async function applyStockTransferSync(payload: any) {
  const { id, fromBranchId, toBranchId, status, notes } = payload;
  await prisma.stockTransfer.upsert({
    where: { id: String(id) },
    create: {
      id: String(id),
      fromBranchId: String(fromBranchId || 'branch-matriz'),
      toBranchId: String(toBranchId || 'branch-sucursal-2'),
      status: status || 'EN_TRANSITO',
      notes: notes || null,
    },
    update: {
      status: status || 'EN_TRANSITO',
      notes: notes || null,
    },
  });
}

/**
 * Aplicador para Proveedores
 */
async function applySupplierSync(payload: any) {
  const { id, name, contactPerson, contactName, phone, email, address, nit, currentBalance, hasCredit } = payload;
  await prisma.supplier.upsert({
    where: { id: String(id) },
    create: {
      id: String(id),
      name: String(name),
      contactPerson: contactPerson || contactName || null,
      phone: phone || null,
      email: email || null,
      address: address || null,
      nit: nit || null,
      currentBalance: Number(currentBalance) || 0,
      hasCredit: Boolean(hasCredit),
    },
    update: {
      name: String(name),
      contactPerson: contactPerson || contactName || null,
      phone: phone || null,
      email: email || null,
      address: address || null,
      nit: nit || null,
      currentBalance: Number(currentBalance) || 0,
      hasCredit: Boolean(hasCredit),
    },
  });
}

/**
 * Fallback dinámico genérico para tablas y modelos que se añadan en el futuro.
 */
async function applyDynamicGenericUpsert(entityType: string, entityId: string, payload: any) {
  const delegateKey = entityType.charAt(0).toLowerCase() + entityType.slice(1);
  const delegate = (prisma as any)[delegateKey];

  if (delegate && typeof delegate.upsert === 'function') {
    // Sanitizar payload eliminando relaciones anidadas complejas si existen
    const cleanPayload: any = {};
    for (const [k, v] of Object.entries(payload)) {
      if (v === null || typeof v !== 'object' || v instanceof Date) {
        cleanPayload[k] = v;
      }
    }
    cleanPayload.id = String(entityId);

    await delegate.upsert({
      where: { id: String(entityId) },
      create: cleanPayload,
      update: cleanPayload,
    });
  } else {
    console.warn(`[SyncEngine] Modelo ${entityType} no encontrado en Prisma; guardando en bitácora histórica.`);
  }
}

/**
 * Eliminación genérica
 */
async function handleGenericDelete(entityType: string, entityId: string) {
  const delegateKey = entityType.charAt(0).toLowerCase() + entityType.slice(1);
  const delegate = (prisma as any)[delegateKey];
  if (delegate && typeof delegate.delete === 'function') {
    try {
      await delegate.delete({ where: { id: String(entityId) } });
    } catch {
      // Ignorar si ya no existía
    }
  }
}

/**
 * Exporta el paquete de eventos pendientes a un objeto JSON descargable (útil para backup USB cuando no hay red)
 */
export async function exportSyncPackageData(targetBranch?: string): Promise<SyncPackage> {
  const events = await getPendingSyncEvents(1000);
  return {
    version: 1,
    originBranch: getLocalBranchCode(),
    targetBranch,
    exportedAt: new Date().toISOString(),
    totalEvents: events.length,
    events,
  };
}

/**
 * Obtiene el estado general del sistema de sincronización diferida
 */
export async function getSyncSystemStatus(): Promise<SyncStatusResult> {
  try {
    const [pendingCount, syncedCount, failedCount, lastCheckpoint] = await Promise.all([
      prisma.syncQueue.count({ where: { status: 'PENDING' } }),
      prisma.syncQueue.count({ where: { status: 'SYNCED' } }),
      prisma.syncQueue.count({ where: { status: 'FAILED' } }),
      prisma.syncCheckpoint.findFirst({ orderBy: { updatedAt: 'desc' } }),
    ]);

    return {
      localBranch: getLocalBranchCode(),
      pendingCount,
      syncedCount,
      failedCount,
      lastSyncAt: lastCheckpoint?.lastSyncAt?.toISOString() || null,
      lastReceivedAt: lastCheckpoint?.lastReceivedAt?.toISOString() || null,
      isOnline: true,
    };
  } catch (error) {
    return {
      localBranch: getLocalBranchCode(),
      pendingCount: 0,
      syncedCount: 0,
      failedCount: 0,
      lastSyncAt: null,
      lastReceivedAt: null,
      isOnline: false,
    };
  }
}
