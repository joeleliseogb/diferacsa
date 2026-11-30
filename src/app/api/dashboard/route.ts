import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

function serializeBigInt(obj: any): any {
  return JSON.parse(
    JSON.stringify(obj, (_, value) =>
      typeof value === 'bigint' ? Number(value) : value
    )
  );
}

const MONTH_NAMES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const period = searchParams.get('period') || '2026'; // '2026', 'all', '2025', '2024', 'month', 'today'
    const branchId = searchParams.get('branchId') || 'all';

    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth();

    let invoiceDateFilter = '';
    let purchaseDateFilter = '';
    let isDailyTrend = false;
    let isYearlyTrend = false;

    const invoiceBranchFilter = branchId !== 'all' ? `AND branchId = '${branchId}'` : '';
    const purchaseBranchFilter = branchId !== 'all' ? `AND branchId = '${branchId}'` : '';
    const stockBranchClause = branchId !== 'all' ? `WHERE warehouseId IN (SELECT id FROM Warehouse WHERE branchId = '${branchId}')` : '';

    if (period === 'all') {
      isYearlyTrend = true;
      invoiceDateFilter = '';
      purchaseDateFilter = '';
    } else if (period === 'today') {
      const todayStart = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0));
      const todayEnd = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999));
      invoiceDateFilter = `AND date >= '${todayStart.toISOString()}' AND date <= '${todayEnd.toISOString()}'`;
      purchaseDateFilter = `AND date >= '${todayStart.toISOString()}' AND date <= '${todayEnd.toISOString()}'`;
      isDailyTrend = true;
    } else if (period === 'month' || period === 'this_month') {
      const startOfMonth = new Date(Date.UTC(currentYear, currentMonth, 1, 0, 0, 0));
      const endOfMonth = new Date(Date.UTC(currentYear, currentMonth + 1, 0, 23, 59, 59, 999));
      invoiceDateFilter = `AND date >= '${startOfMonth.toISOString()}' AND date <= '${endOfMonth.toISOString()}'`;
      purchaseDateFilter = `AND date >= '${startOfMonth.toISOString()}' AND date <= '${endOfMonth.toISOString()}'`;
      isDailyTrend = true;
    } else {
      const targetYear = period.replace(/[^0-9]/g, '') || String(currentYear);
      invoiceDateFilter = `AND date >= '${targetYear}-01-01T00:00:00.000Z' AND date <= '${targetYear}-12-31T23:59:59.999Z'`;
      purchaseDateFilter = `AND date >= '${targetYear}-01-01T00:00:00.000Z' AND date <= '${targetYear}-12-31T23:59:59.999Z'`;
    }

    // Consulta de sucursales disponibles
    const allBranches = await prisma.branch.findMany({
      select: { id: true, code: true, name: true, isMain: true },
      orderBy: { isMain: 'desc' },
    });

    // Consultas en paralelo
    const [
      salesKpiRaw,
      purchasesKpiRaw,
      customersKpiRaw,
      stockKpiRaw,
      trendRaw,
      recentInvoicesRaw,
      branchSummaryRaw,
    ]: any[] = await Promise.all([
      // 1. KPIs de Ventas
      prisma.$queryRawUnsafe(`
        SELECT 
          count(*) as salesCount, 
          coalesce(sum(total), 0) as totalSales,
          count(DISTINCT customerId) as activeCustomers,
          coalesce(avg(total), 0) as averageTicket,
          coalesce(sum(case when isCredit = 1 then total else 0 end), 0) as creditSales,
          coalesce(sum(case when isCredit = 0 then total else 0 end), 0) as cashSales
        FROM Invoice 
        WHERE isCancelled = 0 ${invoiceDateFilter} ${invoiceBranchFilter}
      `),
      // 2. KPIs de Compras / Costos
      prisma.$queryRawUnsafe(`
        SELECT 
          count(*) as purchaseCount, 
          coalesce(sum(total), 0) as totalPurchases 
        FROM Purchase 
        WHERE isCancelled = 0 ${purchaseDateFilter} ${purchaseBranchFilter}
      `),
      // 3. Clientes y Cuentas por Cobrar
      branchId === 'all'
        ? prisma.$queryRawUnsafe(`
            SELECT 
              count(*) as totalCustomers, 
              count(case when currentBalance > 0 then 1 end) as debtorsCount,
              coalesce(sum(case when currentBalance > 0 then currentBalance else 0 end), 0) as totalReceivable 
            FROM Customer
          `)
        : prisma.$queryRawUnsafe(`
            SELECT 
              count(DISTINCT c.id) as totalCustomers, 
              count(DISTINCT case when i.balance > 0 then c.id end) as debtorsCount,
              coalesce(sum(case when i.balance > 0 then i.balance else 0 end), 0) as totalReceivable 
            FROM Customer c
            JOIN Invoice i ON i.customerId = c.id
            WHERE i.branchId = '${branchId}' AND i.isCredit = 1 AND i.isCancelled = 0
          `),
      // 4. Inventario Global / Por Sucursal
      prisma.$queryRawUnsafe(`
        SELECT 
          count(DISTINCT productId) as totalCatalogProducts, 
          coalesce(sum(quantity), 0) as totalUnitsInStock 
        FROM ProductStock
        ${stockBranchClause}
      `),
      // 5. Tendencia temporal para el gráfico
      prisma.$queryRawUnsafe(
        isDailyTrend
          ? `
            SELECT 
              strftime('%d', date) as label, 
              round(sum(total), 2) as total,
              count(*) as salesCount
            FROM Invoice 
            WHERE isCancelled = 0 ${invoiceDateFilter} ${invoiceBranchFilter}
            GROUP BY label 
            ORDER BY label ASC
          `
          : isYearlyTrend
          ? `
            SELECT 
              strftime('%Y', date) as label, 
              round(sum(total), 2) as total,
              count(*) as salesCount
            FROM Invoice 
            WHERE isCancelled = 0 ${invoiceBranchFilter}
            GROUP BY label 
            ORDER BY label ASC
          `
          : `
            SELECT 
              strftime('%m', date) as label, 
              round(sum(total), 2) as total,
              count(*) as salesCount
            FROM Invoice 
            WHERE isCancelled = 0 ${invoiceDateFilter} ${invoiceBranchFilter}
            GROUP BY label 
            ORDER BY label ASC
          `
      ),
      // 6. Actividad y Ventas Recientes
      prisma.$queryRawUnsafe(`
        SELECT 
          inv.id, 
          inv.invoiceNumber, 
          inv.date, 
          round(inv.total, 2) as total, 
          inv.isCredit, 
          coalesce(c.name, 'CONSUMIDOR FINAL') as customerName,
          (SELECT count(*) FROM InvoiceItem ii WHERE ii.invoiceId = inv.id) as itemCount,
          b.name as branchName
        FROM Invoice inv
        LEFT JOIN Customer c ON inv.customerId = c.id
        LEFT JOIN Branch b ON inv.branchId = b.id
        WHERE inv.isCancelled = 0 ${invoiceBranchFilter.replace(/branchId/g, 'inv.branchId')}
        ORDER BY inv.date DESC
        LIMIT 6
      `),
      // 7. Comparativa de Sucursales
      prisma.$queryRawUnsafe(`
        SELECT 
          b.id,
          b.code,
          b.name,
          b.isMain,
          count(i.id) as salesCount,
          coalesce(round(sum(i.total), 2), 0) as totalSales
        FROM Branch b
        LEFT JOIN Invoice i ON i.branchId = b.id AND i.isCancelled = 0 ${invoiceDateFilter.replace(/date/g, 'i.date')}
        GROUP BY b.id
        ORDER BY totalSales DESC
      `),
    ]);

    const salesKpi = salesKpiRaw[0] || {};
    const purchasesKpi = purchasesKpiRaw[0] || {};
    const customersKpi = customersKpiRaw[0] || {};
    const stockKpi = stockKpiRaw[0] || {};

    const totalSalesNum = Number(salesKpi.totalSales || 0);
    const totalPurchasesNum = Number(purchasesKpi.totalPurchases || 0);
    const salesCountNum = Number(salesKpi.salesCount || 0);
    const activeCustomersNum = Number(salesKpi.activeCustomers || 0);

    // Margen operativo y ganancia neta estimada
    const estimatedMarginRate = 0.25; // 25% margen neto/bruto comercial
    let grossProfit = 0;
    let estimatedCosts = 0;

    if (totalPurchasesNum > totalSalesNum * 0.1) {
      grossProfit = Math.max(0, totalSalesNum - totalPurchasesNum);
      estimatedCosts = totalPurchasesNum;
    } else {
      grossProfit = Math.round(totalSalesNum * estimatedMarginRate * 100) / 100;
      estimatedCosts = Math.round(totalSalesNum * (1 - estimatedMarginRate) * 100) / 100;
    }

    const netMarginPct = totalSalesNum > 0 ? Math.round((grossProfit / totalSalesNum) * 1000) / 10 : 25;
    const costsPct = Math.max(0, Math.round((100 - netMarginPct) * 10) / 10);

    // Formatear datos del gráfico
    let chartData: Array<{ name: string; total: number; salesCount: number }> = [];

    if (isDailyTrend) {
      chartData = (trendRaw || []).map((r: any) => ({
        name: `Día ${Number(r.label)}`,
        total: Number(r.total || 0),
        salesCount: Number(r.salesCount || 0),
      }));
    } else if (isYearlyTrend) {
      chartData = (trendRaw || []).map((r: any) => ({
        name: r.label,
        total: Number(r.total || 0),
        salesCount: Number(r.salesCount || 0),
      }));
    } else {
      const monthMap: Record<string, { total: number; salesCount: number }> = {};
      (trendRaw || []).forEach((r: any) => {
        monthMap[r.label] = {
          total: Number(r.total || 0),
          salesCount: Number(r.salesCount || 0),
        };
      });

      chartData = MONTH_NAMES.map((name, idx) => {
        const monthKey = String(idx + 1).padStart(2, '0');
        const match = monthMap[monthKey] || { total: 0, salesCount: 0 };
        return {
          name,
          total: match.total,
          salesCount: match.salesCount,
        };
      });
    }

    const branchesList = [
      { id: 'all', code: 'ALL', name: 'Todas las Sucursales', isMain: false },
      ...allBranches,
    ];

    const branchSummary = (branchSummaryRaw || []).map((b: any) => ({
      id: b.id,
      code: b.code,
      name: b.name,
      isMain: Boolean(b.isMain),
      salesCount: Number(b.salesCount || 0),
      totalSales: Number(b.totalSales || 0),
    }));

    const payload = serializeBigInt({
      period,
      branchId,
      branches: branchesList,
      branchSummary,
      summary: {
        totalSales: totalSalesNum,
        salesCount: salesCountNum,
        activeCustomers: activeCustomersNum,
        averageTicket: Math.round(Number(salesKpi.averageTicket || 0) * 100) / 100,
        creditSales: Number(salesKpi.creditSales || 0),
        cashSales: Number(salesKpi.cashSales || 0),
        totalPurchases: estimatedCosts > 0 ? estimatedCosts : totalPurchasesNum,
        purchaseCount: Number(purchasesKpi.purchaseCount || 0),
        grossProfit: Math.round(grossProfit * 100) / 100,
        netMarginPct,
        costsPct,
        totalCustomers: Number(customersKpi.totalCustomers || 0),
        totalReceivable: Number(customersKpi.totalReceivable || 0),
        debtorsCount: Number(customersKpi.debtorsCount || 0),
        totalCatalogProducts: Number(stockKpi.totalCatalogProducts || 0),
        totalUnitsInStock: Number(stockKpi.totalUnitsInStock || 0),
      },
      chartData,
      composition: [
        { name: 'Costos y Egresos', value: Math.max(1, estimatedCosts > 0 ? estimatedCosts : totalSalesNum - grossProfit), color: '#1E2538', percentage: costsPct },
        { name: 'Ganancia Neta', value: Math.max(1, grossProfit), color: '#F25C3B', percentage: netMarginPct },
      ],
      recentInvoices: recentInvoicesRaw || [],
    });

    return NextResponse.json(payload);
  } catch (error) {
    console.error('Error in GET /api/dashboard:', error);
    return NextResponse.json({ error: 'Error al cargar datos del dashboard' }, { status: 500 });
  }
}
