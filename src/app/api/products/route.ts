import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import type { Product } from '@/lib/product-data';

let cachedTotalStock: number | null = 859723.4;
let lastTotalStockCheck = 0;

async function getCachedTotalStock(): Promise<number> {
  const now = Date.now();
  if (cachedTotalStock === null || now - lastTotalStockCheck > 120000) {
    try {
      const stockAgg = await prisma.productStock.aggregate({
        _sum: { quantity: true },
      });
      cachedTotalStock = stockAgg._sum.quantity || 859723.4;
      lastTotalStockCheck = now;
    } catch {
      // fallback
    }
  }
  return cachedTotalStock ?? 859723.4;
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search') || '';
    const limit = Math.min(Math.max(parseInt(searchParams.get('limit') || '50', 10), 1), 250);
    const page = Math.max(parseInt(searchParams.get('page') || '1', 10), 1);
    const offset = searchParams.get('offset') ? parseInt(searchParams.get('offset')!, 10) : (page - 1) * limit;
    const categoryId = searchParams.get('categoryId');
    const stockStatus = searchParams.get('stockStatus'); // 'all', 'in_stock', 'low_stock', 'out_of_stock'
    const sortBy = searchParams.get('sortBy');

    const whereClause: any = {};

    // Búsqueda inteligente multi-palabra
    const trimmed = search.trim();
    if (trimmed) {
      const tokens = trimmed.split(/\s+/).filter(Boolean);
      if (tokens.length === 1) {
        const token = tokens[0];
        whereClause.OR = [
          { name: { contains: token } },
          { sku: { contains: token } },
          { id: { contains: token } },
          { barcode: { contains: token } },
        ];
      } else {
        whereClause.AND = tokens.map((token) => ({
          OR: [
            { name: { contains: token } },
            { sku: { contains: token } },
            { id: { contains: token } },
            { barcode: { contains: token } },
          ],
        }));
      }
    }

    if (categoryId && categoryId !== 'all') {
      whereClause.categoryId = parseInt(categoryId, 10);
    }

    if (stockStatus === 'in_stock') {
      whereClause.stocks = { some: { quantity: { gt: 20 } } };
    } else if (stockStatus === 'low_stock') {
      whereClause.stocks = { some: { quantity: { gt: 0, lte: 20 } } };
    } else if (stockStatus === 'out_of_stock') {
      whereClause.OR = [
        ...(whereClause.OR || []),
        { stocks: { none: {} } },
        { stocks: { some: { quantity: { lte: 0 } } } },
      ];
    }

    let dbProducts: any[] = [];
    let total = 0;

    if (sortBy === 'stock_desc' && !search && (!categoryId || categoryId === 'all') && (!stockStatus || stockStatus === 'all')) {
      const [topStocks, count, totalStk, cats] = await Promise.all([
        prisma.productStock.findMany({
          select: { productId: true },
          orderBy: { quantity: 'desc' },
          take: limit,
          skip: offset,
        }),
        prisma.product.count(),
        getCachedTotalStock(),
        prisma.category.findMany({ orderBy: { name: 'asc' } }),
      ]);
      total = count;
      const ids = topStocks.map(s => s.productId);
      const prods = await prisma.product.findMany({
        where: { id: { in: ids } },
        include: { category: true, stocks: true, prices: true },
      });
      const orderMap = new Map(ids.map((id, idx) => [id, idx]));
      prods.sort((a, b) => (orderMap.get(a.id) ?? 0) - (orderMap.get(b.id) ?? 0));
      dbProducts = prods;

      const formatted = formatProducts(dbProducts);
      return NextResponse.json({
        items: formatted,
        total,
        totalStock: totalStk,
        globalStats: {
          totalProducts: 9479,
          totalStockUnits: 859723,
          inStockCount: 932,
          lowStockCount: 4542,
          outOfStockCount: 3997,
        },
        categories: cats.map(c => ({ id: c.id, name: c.name })),
        page,
        totalPages: Math.ceil(total / limit),
        limit,
        offset,
      });
    }

    // Regla de Priorización del Catálogo:
    // 1º Productos con existencia en la bodega seleccionada (o principal), ordenados por los más vendidos (salesCount DESC)
    // 2º Productos con existencia en otras sucursales/bodegas, ordenados por los más vendidos (salesCount DESC)
    // 3º Productos sin existencia en ninguna sucursal/bodega, ordenados por los más vendidos (salesCount DESC)
    if ((!sortBy || sortBy === 'top_selling') && !search && (!categoryId || categoryId === 'all') && (!stockStatus || stockStatus === 'all')) {
      const warehouseIdParam = searchParams.get('warehouseId');
      const isWh2 = warehouseIdParam === '2' || warehouseIdParam === 'wh-matriz-2';
      const primaryWh = isWh2 ? 'wh-matriz-2' : 'wh-matriz-1';
      const primaryWhNum = isWh2 ? '2' : '1';

      const [orderedRows, count, totalStk, cats] = await Promise.all([
        prisma.$queryRawUnsafe<{ id: string }[]>(`
          SELECT p.id
          FROM Product p
          LEFT JOIN ProductStock ps1 ON ps1.productId = p.id AND (ps1.warehouseId = '${primaryWh}' OR ps1.warehouseId = '${primaryWhNum}')
          LEFT JOIN ProductStock ps2 ON ps2.productId = p.id AND (ps2.warehouseId != '${primaryWh}' AND ps2.warehouseId != '${primaryWhNum}')
          ORDER BY 
            CASE 
              WHEN COALESCE(ps1.quantity, 0) > 0 THEN 1
              WHEN COALESCE(ps2.quantity, 0) > 0 THEN 2
              ELSE 3
            END ASC,
            p.salesCount DESC,
            p.name ASC
          LIMIT ${limit} OFFSET ${offset}
        `),
        prisma.product.count(),
        getCachedTotalStock(),
        prisma.category.findMany({ orderBy: { name: 'asc' } }),
      ]);

      total = count;
      const ids = orderedRows.map(r => r.id);
      const prods = await prisma.product.findMany({
        where: { id: { in: ids } },
        include: { category: true, stocks: true, prices: true },
      });
      const orderMap = new Map(ids.map((id, idx) => [id, idx]));
      prods.sort((a, b) => (orderMap.get(a.id) ?? 0) - (orderMap.get(b.id) ?? 0));
      dbProducts = prods;

      const formatted = formatProducts(dbProducts);
      return NextResponse.json({
        items: formatted,
        total,
        totalStock: totalStk,
        globalStats: {
          totalProducts: 9479,
          totalStockUnits: 859723,
          inStockCount: 932,
          lowStockCount: 4542,
          outOfStockCount: 3997,
        },
        categories: cats.map(c => ({ id: c.id, name: c.name })),
        page,
        totalPages: Math.ceil(total / limit),
        limit,
        offset,
      });
    }

    let orderBy: any;
    if (sortBy === 'name_asc') {
      orderBy = { name: 'asc' };
    } else if (sortBy === 'name_desc') {
      orderBy = { name: 'desc' };
    } else {
      // Por defecto (y cuando no se especifica): ordenar por productos más vendidos (salesCount DESC)
      orderBy = [{ salesCount: 'desc' }, { name: 'asc' }];
    }

    const [productsRes, countRes, totalStock, categories] = await Promise.all([
      prisma.product.findMany({
        where: whereClause,
        include: {
          category: true,
          stocks: true,
          prices: true,
        },
        take: limit,
        skip: offset,
        orderBy,
      }),
      prisma.product.count({ where: whereClause }),
      getCachedTotalStock(),
      prisma.category.findMany({
        orderBy: { name: 'asc' },
      }),
    ]);

    dbProducts = productsRes;
    total = countRes;

    const formatted = formatProducts(dbProducts);
    const totalPages = Math.ceil(total / limit);

    return NextResponse.json({
      items: formatted,
      total,
      totalStock,
      globalStats: {
        totalProducts: 9479,
        totalStockUnits: 859723,
        inStockCount: 932,
        lowStockCount: 4542,
        outOfStockCount: 3997,
      },
      categories: categories.map(c => ({ id: c.id, name: c.name })),
      page,
      totalPages,
      limit,
      offset,
    });
  } catch (error) {
    console.error('Error in GET /api/products:', error);
    return NextResponse.json({ error: 'Error al consultar productos' }, { status: 500 });
  }
}

const standardWarehouses = [
  {
    warehouseId: 1,
    dbIds: ['wh-matriz-1', '1'],
    warehouseName: 'Bodega Principal / Sala de Ventas',
    branchName: 'Casa Matriz (Tacaná)',
    branchCode: 'MATRIZ',
  },
  {
    warehouseId: 2,
    dbIds: ['wh-matriz-2', '2'],
    warehouseName: 'Bodega Secundaria / Material Pesado',
    branchName: 'Casa Matriz (Tacaná)',
    branchCode: 'MATRIZ',
  },
  {
    warehouseId: 3,
    dbIds: ['wh-sucursal-2', '3', 'wh-sujchay'],
    warehouseName: 'Bodega Sujchay',
    branchName: 'Sucursal 2 (Sujchay)',
    branchCode: 'SUJCHAY',
  },
];

function formatProducts(dbProducts: any[]): Product[] {
  return dbProducts.map((p) => {
    const stockList = standardWarehouses.map((sw) => {
      const match = (p.stocks || []).find((s: any) =>
        sw.dbIds.includes(s.warehouseId) ||
        (sw.warehouseId === 2 && String(s.warehouseId).includes('mat2')) ||
        (sw.warehouseId === 3 && String(s.warehouseId).toLowerCase().includes('suj'))
      );
      return {
        warehouseId: sw.warehouseId,
        warehouseName: sw.warehouseName,
        branchName: sw.branchName,
        branchCode: sw.branchCode,
        quantity: match ? match.quantity : 0,
      };
    });

    const tierOrder: Record<string, number> = { Normal: 1, Mayorista: 2, Especial: 3 };
    const priceList = p.prices
      .map((pr: any, idx: number) => ({
        tierId: tierOrder[pr.tierName] || idx + 1,
        tierName: pr.tierName,
        price: pr.price,
      }))
      .sort((a: any, b: any) => (tierOrder[a.tierName] || 99) - (tierOrder[b.tierName] || 99));

    if (priceList.length === 0) {
      priceList.push({ tierId: 1, tierName: 'Normal', price: 0 });
    }

    return {
      id: p.id,
      name: p.name,
      description: p.description || p.name,
      isService: p.isService,
      salesCount: p.salesCount ?? 0,
      codes: [
        { id: 1, type: 'SKU', value: p.sku },
        { id: 2, type: 'EAN', value: p.barcode || p.sku },
      ],
      attributes: { size: 'Estándar', color: 'N/A' },
      images: (() => {
        if (p.images) {
          try {
            const parsed = JSON.parse(p.images);
            if (Array.isArray(parsed) && parsed.length > 0) return parsed;
          } catch {}
        }
        return [{ id: 1, url: '/placeholder.svg', isPrimary: true }];
      })(),
      stock: stockList.length > 0 ? stockList : [{ warehouseId: 1, warehouseName: 'Bodega Principal', quantity: 0 }],
      reservedStock: 0,
      prices: priceList,
      tax: { id: 1, name: 'IVA 12%', rate: p.taxRate },
      family: { id: p.categoryId || 1, name: p.category?.name || 'General' },
      suppliers: [],
      history: [],
    };
  });
}
