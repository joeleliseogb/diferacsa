import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { enqueueSync } from '@/lib/sync-service';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search') || '';
    const limit = parseInt(searchParams.get('limit') || '50', 10);
    const offset = parseInt(searchParams.get('offset') || '0', 10);
    const customerId = searchParams.get('customerId');

    const whereClause: any = {};
    if (search) {
      whereClause.OR = [
        { invoiceNumber: { contains: search } },
        { id: { contains: search } },
        { customer: { name: { contains: search } } },
        { customer: { nit: { contains: search } } },
      ];
    }
    if (customerId) {
      whereClause.customerId = customerId;
    }

    const [invoices, total] = await Promise.all([
      prisma.invoice.findMany({
        where: whereClause,
        include: {
          customer: {
            select: {
              id: true,
              name: true,
              nit: true,
            },
          },
          items: {
            take: 10,
          },
        },
        take: limit,
        skip: offset,
        orderBy: { date: 'desc' },
      }),
      prisma.invoice.count({ where: whereClause }),
    ]);

    const formatted = invoices.map((inv) => ({
      invoice: inv.invoiceNumber || inv.id,
      id: inv.id,
      date: inv.date ? inv.date.toISOString().split('T')[0] : '',
      customerName: inv.customer?.name || 'Consumidor Final',
      customerId: inv.customerId || 'CF',
      customerNit: inv.customer?.nit || 'CF',
      total: `Q${inv.total.toFixed(2)}`,
      totalNumber: inv.total,
      remaining: inv.balance,
      status: inv.isCancelled ? 'Anulado' : inv.balance > 0 ? 'Pendiente' : 'Pagado',
      paymentMethod: inv.isCredit ? 'Crédito' : 'Efectivo',
      branchId: inv.branchId,
      cashierName: inv.cashierName || 'Cajero',
      itemsCount: inv.items.length,
    }));

    return NextResponse.json({
      items: formatted,
      total,
      limit,
      offset,
    });
  } catch (error) {
    console.error('Error in GET /api/invoices:', error);
    return NextResponse.json({ error: 'Error al consultar facturas' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const id = body.id || `INV-${Date.now()}`;
    const invoiceNumber = body.invoiceNumber || id;
    const branchId = body.branchId || 'branch-matriz';
    const warehouseId = body.warehouseId || 'wh-matriz-1';
    const total = parseFloat(body.total) || 0;
    const subtotal = parseFloat(body.subtotal) || total / 1.12;
    const taxAmount = parseFloat(body.taxAmount) || total - subtotal;

    const invoice = await prisma.invoice.create({
      data: {
        id,
        invoiceNumber,
        customerId: body.customerId || 'CF',
        branchId,
        total,
        balance: body.isCredit ? total : 0,
        isCredit: Boolean(body.isCredit),
        isCancelled: false,
        cashierName: body.cashierName || 'Cajero Mostrador',
        date: body.date ? new Date(body.date) : new Date(),
        items: {
          create: (body.items || []).map((it: any, idx: number) => ({
            id: it.id || `${id}-ITEM-${idx + 1}`,
            productId: it.productId || it.sku,
            quantity: Number(it.qty || it.quantity || 1),
            price: Number(it.price || it.unitPrice || 0),
            total: (Number(it.qty || it.quantity || 1)) * (Number(it.price || it.unitPrice || 0)),
          })),
        },
      },
    });

    // Descontar inventario localmente por cada artículo
    for (const it of body.items || []) {
      const prodId = it.productId || it.sku;
      const qtySold = it.qty || it.quantity || 1;

      try {
        await prisma.productStock.upsert({
          where: {
            productId_warehouseId: {
              productId: prodId,
              warehouseId,
            },
          },
          update: {
            quantity: { decrement: qtySold },
          },
          create: {
            productId: prodId,
            warehouseId,
            quantity: -qtySold,
          },
        });
      } catch (err) {
        console.warn(`[Invoices] Stock update failed for product ${prodId}:`, err);
      }
    }

    // Encolar evento en la cola de sincronización diferida
    await enqueueSync('Invoice', 'UPSERT', id, { ...body, id, invoiceNumber });

    return NextResponse.json({ success: true, invoice });
  } catch (error: any) {
    console.error('Error in POST /api/invoices:', error);
    return NextResponse.json({ error: 'Error al registrar venta', message: error.message }, { status: 500 });
  }
}
