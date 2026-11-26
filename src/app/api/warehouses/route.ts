import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const branchCode = searchParams.get('branchCode');

    const whereClause: any = {};
    if (branchCode) {
      whereClause.branch = { code: branchCode };
    }

    const warehouses = await prisma.warehouse.findMany({
      where: whereClause,
      include: {
        branch: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
      },
      orderBy: { isDefault: 'desc' },
    });

    const getCanonicalWarehouseId = (dbId: string): number => {
      if (dbId === 'wh-matriz-1' || dbId === '1') return 1;
      if (dbId === 'wh-matriz-2' || dbId === '2') return 2;
      if (dbId === 'wh-sucursal-2' || dbId === '3' || dbId.toLowerCase().includes('suj')) return 3;
      return 1;
    };

    const formatted = warehouses
      .map((w) => ({
        id: getCanonicalWarehouseId(w.id),
        dbId: w.id,
        code: w.code,
        name: w.name,
        location: w.id === 'wh-sucursal-2' ? 'Sujchay, Tacaná' : 'Tacaná, San Marcos',
        capacity: w.id === 'wh-matriz-2' ? '2500 m²' : '1500 m²',
        manager: w.id === 'wh-matriz-1' ? 'Melvin René González' : 'Seyler González',
        branch: w.branch?.name || (w.id === 'wh-sucursal-2' ? 'Sucursal 2 (Sujchay)' : 'Casa Matriz - Ferretería González (Tacaná)'),
        isDefault: w.isDefault,
      }))
      .sort((a, b) => a.id - b.id);

    return NextResponse.json({ items: formatted });
  } catch (error) {
    console.error('Error in GET /api/warehouses:', error);
    return NextResponse.json({ error: 'Error al consultar bodegas' }, { status: 500 });
  }
}
