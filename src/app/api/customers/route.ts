import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import type { Customer } from '@/lib/data';
import { enqueueSync } from '@/lib/sync-service';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search') || '';
    const limit = parseInt(searchParams.get('limit') || '50', 10);
    const offset = parseInt(searchParams.get('offset') || '0', 10);

    const whereClause: any = {};
    if (search) {
      whereClause.OR = [
        { name: { contains: search } },
        { nit: { contains: search } },
        { id: { contains: search } },
        { phone: { contains: search } },
      ];
    }

    const [dbCustomers, total] = await Promise.all([
      prisma.customer.findMany({
        where: whereClause,
        take: limit,
        skip: offset,
        orderBy: { name: 'asc' },
      }),
      prisma.customer.count({ where: whereClause }),
    ]);

    const formatted: Customer[] = dbCustomers.map((c) => ({
      id: c.id,
      name: c.name,
      email: c.email || '',
      phones: c.phone ? [{ id: 1, number: c.phone, isPrimary: true }] : [],
      type: c.hasCredit ? 'Mayorista' : 'Minorista',
      avatar: c.name.substring(0, 2).toUpperCase(),
      nit: c.nit || 'CF',
      fiscalName: c.fiscalName || c.name,
      totalSpent: '0.00',
      lastPurchase: c.createdAt.toISOString().split('T')[0],
      priceTier: c.priceTier,
      creditLimit: c.creditLimit.toFixed(2),
      creditTerms: c.hasCredit ? 'Crédito 30 días' : 'Contado',
      currentBalance: c.currentBalance.toFixed(2),
      usualPaymentMethod: c.hasCredit ? 'Crédito' : 'Efectivo',
      maxSalesDiscount: c.maxDiscount.toFixed(2),
      addresses: c.address ? [{ id: 1, street: c.address, city: 'Tacaná', isPrimary: true }] : [],
      purchaseHistory: [],
      notes: '',
    }));

    return NextResponse.json({
      items: formatted,
      total,
      limit,
      offset,
    });
  } catch (error) {
    console.error('Error in GET /api/customers:', error);
    return NextResponse.json({ error: 'Error al consultar clientes' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body: Customer = await request.json();
    const id = body.id || `CUST-${Date.now()}`;
    const phone = body.phones?.[0]?.number || '';
    const address = body.addresses?.[0]?.street || '';

    const saved = await prisma.customer.upsert({
      where: { id },
      create: {
        id,
        name: body.name,
        nit: body.nit || 'CF',
        fiscalName: body.fiscalName || body.name,
        email: body.email || null,
        phone: phone || null,
        address: address || null,
        priceTier: body.priceTier || 'Normal',
        hasCredit: body.type === 'Mayorista',
      },
      update: {
        name: body.name,
        nit: body.nit || 'CF',
        fiscalName: body.fiscalName || body.name,
        email: body.email || null,
        phone: phone || null,
        address: address || null,
        priceTier: body.priceTier || 'Normal',
        hasCredit: body.type === 'Mayorista',
      },
    });

    // Registrar en cola de sincronización diferida
    await enqueueSync('Customer', 'UPSERT', id, body);

    return NextResponse.json({ success: true, customer: saved });
  } catch (error: any) {
    console.error('Error in POST /api/customers:', error);
    return NextResponse.json({ error: 'Error al guardar cliente', message: error.message }, { status: 500 });
  }
}
