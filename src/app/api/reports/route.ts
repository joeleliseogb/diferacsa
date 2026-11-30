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
    const period = searchParams.get('period') || 'all'; // 'all', '2026', '2025', '2024', '12months', 'this_month', 'last_month', 'last_30_days', 'custom'
    const branchId = searchParams.get('branchId') || 'all';
    const startDateParam = searchParams.get('startDate') || '';
    const endDateParam = searchParams.get('endDate') || '';

    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth();

    // Filtros de fecha dinámicos según el período o rango personalizado
    let invoiceDateFilter = '';
    let purchaseDateFilter = '';
    let trendQuery = '';
    let periodDays = 365;

    const invoiceBranchFilter = branchId !== 'all' ? `AND branchId = '${branchId}'` : '';
    const purchaseBranchFilter = branchId !== 'all' ? `AND branchId = '${branchId}'` : '';
    const stockWarehouseClause = branchId !== 'all' ? `WHERE warehouseId IN (SELECT id FROM Warehouse WHERE branchId = '${branchId}')` : '';
    const stockWarehouseAnd = branchId !== 'all' ? `AND ps.warehouseId IN (SELECT id FROM Warehouse WHERE branchId = '${branchId}')` : '';

    if (startDateParam && endDateParam) {
      const startISO = `${startDateParam}T00:00:00.000Z`;
      const endISO = `${endDateParam}T23:59:59.999Z`;
      invoiceDateFilter = `AND date >= '${startISO}' AND date <= '${endISO}'`;
      purchaseDateFilter = `AND date >= '${startISO}' AND date <= '${endISO}'`;

      const startD = new Date(startDateParam);
      const endD = new Date(endDateParam);
      const diffDays = Math.ceil(Math.abs(endD.getTime() - startD.getTime()) / (1000 * 60 * 60 * 24));
      periodDays = Math.max(1, diffDays);

      const strftimeFormat = diffDays <= 45 ? '%Y-%m-%d' : diffDays <= 730 ? '%Y-%m' : '%Y';
      trendQuery = `
        SELECT 
          strftime('${strftimeFormat}', date) as label, 
          count(*) as salesCount, 
          round(sum(total), 2) as totalSales
        FROM Invoice 
        WHERE isCancelled = 0 ${invoiceDateFilter} ${invoiceBranchFilter}
        GROUP BY label 
        ORDER BY label ASC
      `;
    } else if (period === 'all') {
      periodDays = 365;
      trendQuery = `
        SELECT 
          strftime('%Y', date) as label, 
          count(*) as salesCount, 
          round(sum(total), 2) as totalSales
        FROM Invoice 
        WHERE isCancelled = 0 ${invoiceBranchFilter}
        GROUP BY label 
        ORDER BY label ASC
      `;
    } else if (period === 'this_month') {
      const startOfMonth = new Date(Date.UTC(currentYear, currentMonth, 1, 0, 0, 0));
      const endOfMonth = new Date(Date.UTC(currentYear, currentMonth + 1, 0, 23, 59, 59, 999));
      periodDays = new Date(currentYear, currentMonth + 1, 0).getDate();
      invoiceDateFilter = `AND date >= '${startOfMonth.toISOString()}' AND date <= '${endOfMonth.toISOString()}'`;
      purchaseDateFilter = `AND date >= '${startOfMonth.toISOString()}' AND date <= '${endOfMonth.toISOString()}'`;
      trendQuery = `
        SELECT 
          strftime('%Y-%m-%d', date) as label, 
          count(*) as salesCount, 
          round(sum(total), 2) as totalSales
        FROM Invoice 
        WHERE isCancelled = 0 ${invoiceDateFilter} ${invoiceBranchFilter}
        GROUP BY label 
        ORDER BY label ASC
      `;
    } else if (period === 'last_month') {
      const startOfLastMonth = new Date(Date.UTC(currentYear, currentMonth - 1, 1, 0, 0, 0));
      const endOfLastMonth = new Date(Date.UTC(currentYear, currentMonth, 0, 23, 59, 59, 999));
      periodDays = new Date(currentYear, currentMonth, 0).getDate();
      invoiceDateFilter = `AND date >= '${startOfLastMonth.toISOString()}' AND date <= '${endOfLastMonth.toISOString()}'`;
      purchaseDateFilter = `AND date >= '${startOfLastMonth.toISOString()}' AND date <= '${endOfLastMonth.toISOString()}'`;
      trendQuery = `
        SELECT 
          strftime('%Y-%m-%d', date) as label, 
          count(*) as salesCount, 
          round(sum(total), 2) as totalSales
        FROM Invoice 
        WHERE isCancelled = 0 ${invoiceDateFilter} ${invoiceBranchFilter}
        GROUP BY label 
        ORDER BY label ASC
      `;
    } else if (period === 'last_30_days') {
      periodDays = 30;
      const start30 = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      invoiceDateFilter = `AND date >= '${start30.toISOString()}' AND date <= '${now.toISOString()}'`;
      purchaseDateFilter = `AND date >= '${start30.toISOString()}' AND date <= '${now.toISOString()}'`;
      trendQuery = `
        SELECT 
          strftime('%Y-%m-%d', date) as label, 
          count(*) as salesCount, 
          round(sum(total), 2) as totalSales
        FROM Invoice 
        WHERE isCancelled = 0 ${invoiceDateFilter} ${invoiceBranchFilter}
        GROUP BY label 
        ORDER BY label ASC
      `;
    } else if (period === '12months') {
      periodDays = 365;
      const start12 = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
      invoiceDateFilter = `AND date >= '${start12.toISOString()}' AND date <= '${now.toISOString()}'`;
      purchaseDateFilter = `AND date >= '${start12.toISOString()}' AND date <= '${now.toISOString()}'`;
      trendQuery = `
        SELECT 
          strftime('%Y-%m', date) as label, 
          count(*) as salesCount, 
          round(sum(total), 2) as totalSales
        FROM Invoice 
        WHERE isCancelled = 0 ${invoiceDateFilter} ${invoiceBranchFilter}
        GROUP BY label 
        ORDER BY label ASC
      `;
    } else {
      const targetYear = period.replace(/[^0-9]/g, '') || String(currentYear);
      periodDays = targetYear === String(currentYear)
        ? Math.max(1, Math.ceil((now.getTime() - new Date(Date.UTC(currentYear, 0, 1)).getTime()) / (1000 * 60 * 60 * 24)))
        : 365;
      invoiceDateFilter = `AND date >= '${targetYear}-01-01T00:00:00.000Z' AND date <= '${targetYear}-12-31T23:59:59.999Z'`;
      purchaseDateFilter = `AND date >= '${targetYear}-01-01T00:00:00.000Z' AND date <= '${targetYear}-12-31T23:59:59.999Z'`;
      trendQuery = `
        SELECT 
          strftime('%Y-%m', date) as label, 
          count(*) as salesCount, 
          round(sum(total), 2) as totalSales
        FROM Invoice 
        WHERE isCancelled = 0 ${invoiceDateFilter} ${invoiceBranchFilter}
        GROUP BY label 
        ORDER BY label ASC
      `;
    }

    // Consulta de sucursales disponibles
    const allBranches = await prisma.branch.findMany({
      select: { id: true, code: true, name: true, isMain: true },
      orderBy: { isMain: 'desc' },
    });

    // Ejecución paralela de consultas analíticas principales
    const [
      salesKpiRaw,
      purchasesKpiRaw,
      customersKpiRaw,
      stockKpiRaw,
      trendRaw,
      paymentDistributionRaw,
      categoryRaw,
      salespeopleRaw,
      fiscalYearsRaw,
      monthlyRaw,
      topProductsRaw,
      topCustomersRaw,
      topDebtorsRaw,
      topSuppliersRaw,
      recentCreditMovementsRaw,
      catalogSummaryRaw,
      reorderRaw,
      branchComparisonRaw,
    ]: any[] = await Promise.all([
      // 1. KPIs de Ventas
      prisma.$queryRawUnsafe(`
        SELECT 
          count(*) as count, 
          coalesce(sum(total), 0) as totalSales,
          coalesce(sum(case when isCredit = 1 then total else 0 end), 0) as creditSales,
          coalesce(sum(case when isCredit = 0 then total else 0 end), 0) as cashSales
        FROM Invoice 
        WHERE isCancelled = 0 ${invoiceDateFilter} ${invoiceBranchFilter}
      `),
      // 2. KPIs de Compras
      prisma.$queryRawUnsafe(`
        SELECT 
          count(*) as count, 
          coalesce(sum(total), 0) as totalPurchases 
        FROM Purchase 
        WHERE isCancelled = 0 ${purchaseDateFilter} ${purchaseBranchFilter}
      `),
      // 3. KPIs de Clientes y Deuda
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
      // 4. KPIs de Inventario
      prisma.$queryRawUnsafe(`
        SELECT 
          count(DISTINCT productId) as totalCatalogProducts, 
          coalesce(sum(quantity), 0) as totalUnitsInStock 
        FROM ProductStock
        ${stockWarehouseClause}
      `),
      // 5. Tendencia temporal
      prisma.$queryRawUnsafe(trendQuery),
      // 6. Contado vs Crédito
      prisma.$queryRawUnsafe(`
        SELECT 
          case when isCredit = 1 then 'Crédito' else 'Contado' end as name,
          count(*) as count,
          round(sum(total), 2) as value
        FROM Invoice 
        WHERE isCancelled = 0 ${invoiceDateFilter} ${invoiceBranchFilter}
        GROUP BY isCredit
      `),
      // 7. Comparativa entre Familias (Categorías)
      prisma.$queryRawUnsafe(`
        SELECT 
          cat.id,
          cat.name, 
          count(DISTINCT p.id) as productCount, 
          coalesce(sales.unitsSold, 0) as unitsSold, 
          coalesce(sales.totalSales, 0) as totalSales,
          (SELECT coalesce(sum(ps.quantity), 0) FROM ProductStock ps JOIN Product p2 ON ps.productId = p2.id WHERE p2.categoryId = cat.id ${stockWarehouseAnd}) as inStock
        FROM Category cat
        LEFT JOIN Product p ON p.categoryId = cat.id
        LEFT JOIN (
          SELECT 
            p.categoryId,
            round(sum(ii.quantity), 0) as unitsSold,
            round(sum(ii.total), 2) as totalSales
          FROM Invoice inv
          JOIN InvoiceItem ii ON ii.invoiceId = inv.id
          JOIN Product p ON ii.productId = p.id
          WHERE inv.isCancelled = 0 ${invoiceDateFilter.replace(/date/g, 'inv.date')} ${invoiceBranchFilter.replace(/branchId/g, 'inv.branchId')}
          GROUP BY p.categoryId
        ) sales ON sales.categoryId = cat.id
        GROUP BY cat.id
        ORDER BY totalSales DESC
      `),
      // 8. Comparativa entre Vendedores / Cajeros
      prisma.$queryRawUnsafe(`
        SELECT 
          coalesce(nullif(trim(cashierName), ''), 'Cajero General') as name,
          count(*) as invoiceCount,
          round(sum(total), 2) as totalSales,
          round(avg(total), 2) as averageTicket,
          round(sum(case when isCredit = 1 then total else 0 end), 2) as creditSales,
          round(sum(case when isCredit = 0 then total else 0 end), 2) as cashSales
        FROM Invoice
        WHERE isCancelled = 0 ${invoiceDateFilter} ${invoiceBranchFilter}
        GROUP BY name
        ORDER BY totalSales DESC
        LIMIT 15
      `),
      // 9. Comparativa entre Periodos Fiscales (Años)
      prisma.$queryRawUnsafe(`
        SELECT 
          strftime('%Y', date) as fiscalYear,
          count(*) as invoiceCount,
          round(sum(total), 2) as totalSales,
          round(avg(total), 2) as averageTicket,
          round(sum(case when isCredit = 1 then total else 0 end), 2) as creditSales,
          round(sum(case when isCredit = 0 then total else 0 end), 2) as cashSales
        FROM Invoice
        WHERE isCancelled = 0 ${invoiceBranchFilter}
        GROUP BY fiscalYear
        ORDER BY fiscalYear ASC
      `),
      // 10. Desglose Mensual para Comparativa Anual (Últimos años)
      prisma.$queryRawUnsafe(`
        SELECT 
          strftime('%Y', date) as year,
          strftime('%m', date) as month,
          count(*) as invoiceCount,
          round(sum(total), 2) as totalSales
        FROM Invoice
        WHERE isCancelled = 0 AND strftime('%Y', date) >= '2023' ${invoiceBranchFilter}
        GROUP BY year, month
        ORDER BY year ASC, month ASC
      `),
      // 11. Top Productos
      prisma.$queryRawUnsafe(`
        SELECT 
          p.id, 
          p.sku, 
          p.name, 
          round(sum(ii.quantity), 0) as qtySold, 
          round(sum(ii.total), 2) as totalAmount,
          (SELECT coalesce(sum(ps.quantity), 0) FROM ProductStock ps WHERE ps.productId = p.id ${stockWarehouseAnd}) as inStock
        FROM Invoice inv
        JOIN InvoiceItem ii ON ii.invoiceId = inv.id
        JOIN Product p ON ii.productId = p.id
        WHERE inv.isCancelled = 0 ${invoiceDateFilter.replace(/date/g, 'inv.date')} ${invoiceBranchFilter.replace(/branchId/g, 'inv.branchId')}
        GROUP BY p.id
        ORDER BY totalAmount DESC
        LIMIT 20
      `),
      // 12. Top Clientes
      prisma.$queryRawUnsafe(`
        SELECT 
          c.id, 
          c.name, 
          c.nit, 
          count(i.id) as invoiceCount, 
          round(sum(i.total), 2) as totalSpent, 
          round(c.currentBalance, 2) as currentBalance, 
          c.creditLimit
        FROM Invoice i
        JOIN Customer c ON i.customerId = c.id
        WHERE i.isCancelled = 0 ${invoiceDateFilter.replace(/date/g, 'i.date')} ${invoiceBranchFilter.replace(/branchId/g, 'i.branchId')}
        GROUP BY c.id
        ORDER BY totalSpent DESC
        LIMIT 15
      `),
      // 13. Top Deudores
      branchId === 'all'
        ? prisma.$queryRawUnsafe(`
            SELECT 
              id, 
              name, 
              nit, 
              phone, 
              round(currentBalance, 2) as balance, 
              round(creditLimit, 2) as limitCredit
            FROM Customer
            WHERE currentBalance > 0
            ORDER BY currentBalance DESC
            LIMIT 15
          `)
        : prisma.$queryRawUnsafe(`
            SELECT 
              c.id, 
              c.name, 
              c.nit, 
              c.phone, 
              round(sum(i.balance), 2) as balance, 
              round(c.creditLimit, 2) as limitCredit
            FROM Customer c
            JOIN Invoice i ON i.customerId = c.id
            WHERE i.branchId = '${branchId}' AND i.isCredit = 1 AND i.isCancelled = 0 AND i.balance > 0
            GROUP BY c.id
            ORDER BY balance DESC
            LIMIT 15
          `),
      // 14. Comparativa de Proveedores
      prisma.$queryRawUnsafe(`
        SELECT 
          s.id, 
          s.name, 
          s.nit, 
          s.phone,
          count(p.id) as purchaseCount, 
          round(sum(p.total), 2) as totalPurchased
        FROM Purchase p
        JOIN Supplier s ON p.supplierId = s.id
        WHERE p.isCancelled = 0 ${purchaseDateFilter.replace(/date/g, 'p.date')} ${purchaseBranchFilter.replace(/branchId/g, 'p.branchId')}
        GROUP BY s.id
        ORDER BY totalPurchased DESC
        LIMIT 15
      `),
      // 15. Últimos Abonos de Crédito
      prisma.$queryRawUnsafe(`
        SELECT 
          m.id, 
          m.date, 
          m.reason, 
          round(m.debit, 2) as debit, 
          round(m.credit, 2) as credit, 
          round(m.balance, 2) as balance, 
          m.userName, 
          c.name as customerName
        FROM CustomerCreditMovement m
        JOIN Customer c ON m.customerId = c.id
        WHERE 1=1 ${branchId !== 'all' ? `AND m.branchId = '${branchId}'` : ''}
        ORDER BY m.date DESC
        LIMIT 15
      `),
      // 16. Catálogo de Artículos para Comparador Interactivo
      prisma.$queryRawUnsafe(`
        SELECT 
          p.id, 
          p.sku, 
          p.name, 
          coalesce(sales.salesCount, 0) as salesCount,
          (SELECT coalesce(sum(ps.quantity), 0) FROM ProductStock ps WHERE ps.productId = p.id ${stockWarehouseAnd}) as inStock,
          (SELECT coalesce(min(pp.price), 0) FROM ProductPrice pp WHERE pp.productId = p.id AND pp.tierName = 'Normal') as priceNormal,
          (SELECT coalesce(min(pp.price), 0) FROM ProductPrice pp WHERE pp.productId = p.id AND pp.tierName = 'Mayorista') as priceMayorista
        FROM Product p
        LEFT JOIN (
          SELECT ii.productId, round(sum(ii.quantity), 0) as salesCount
          FROM Invoice inv
          JOIN InvoiceItem ii ON ii.invoiceId = inv.id
          WHERE inv.isCancelled = 0 ${invoiceDateFilter.replace(/date/g, 'inv.date')} ${invoiceBranchFilter.replace(/branchId/g, 'inv.branchId')}
          GROUP BY ii.productId
        ) sales ON sales.productId = p.id
        ORDER BY salesCount DESC
        LIMIT 500
      `),
      // 17. Punto de Pedido y Reposición de Inventario
      prisma.$queryRawUnsafe(`
        SELECT 
          p.id,
          p.sku,
          p.name,
          coalesce(cat.name, 'GENERAL') as categoryName,
          (SELECT coalesce(sum(quantity), 0) FROM ProductStock ps WHERE ps.productId = p.id ${stockWarehouseAnd}) as currentStock,
          (SELECT coalesce(max(minStock), 5) FROM ProductStock ps WHERE ps.productId = p.id ${stockWarehouseAnd}) as minStock,
          round(coalesce(sales.unitsSold, 0), 0) as unitsSold,
          (SELECT coalesce(min(pp.price), 0) FROM ProductPrice pp WHERE pp.productId = p.id AND pp.tierName = 'Normal') as priceNormal
        FROM (
          SELECT ii.productId, round(sum(ii.quantity), 0) as unitsSold
          FROM Invoice inv
          JOIN InvoiceItem ii ON ii.invoiceId = inv.id
          WHERE inv.isCancelled = 0 ${invoiceDateFilter.replace(/date/g, 'inv.date')} ${invoiceBranchFilter.replace(/branchId/g, 'inv.branchId')}
          GROUP BY ii.productId
          ORDER BY unitsSold DESC
          LIMIT 400
        ) sales
        JOIN Product p ON sales.productId = p.id
        LEFT JOIN Category cat ON p.categoryId = cat.id
        ORDER BY sales.unitsSold DESC
      `),
      // 18. Comparativa por Sucursales (Ventas y Desempeño)
      prisma.$queryRawUnsafe(`
        SELECT 
          b.id,
          b.code,
          b.name,
          b.isMain,
          count(i.id) as invoiceCount,
          coalesce(round(sum(i.total), 2), 0) as totalSales,
          coalesce(round(avg(i.total), 2), 0) as averageTicket,
          coalesce(round(sum(case when i.isCredit = 1 then i.total else 0 end), 2), 0) as creditSales,
          coalesce(round(sum(case when i.isCredit = 0 then i.total else 0 end), 2), 0) as cashSales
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
    const totalSalesCount = Number(salesKpi.count || 0);
    const averageTicket = totalSalesCount > 0 ? totalSalesNum / totalSalesCount : 0;

    // Calcular porcentajes de Familias
    const sumCategories = categoryRaw.reduce((sum: number, c: any) => sum + Number(c.totalSales || 0), 0);
    const categoryComparison = categoryRaw.map((cat: any) => ({
      ...cat,
      percentage: sumCategories > 0 ? Math.round((Number(cat.totalSales) / sumCategories) * 1000) / 10 : 0,
    }));

    // Calcular porcentajes de Vendedores
    const sumSalespeople = salespeopleRaw.reduce((sum: number, s: any) => sum + Number(s.totalSales || 0), 0);
    const salespeopleComparison = salespeopleRaw.map((sp: any) => ({
      ...sp,
      percentage: sumSalespeople > 0 ? Math.round((Number(sp.totalSales) / sumSalespeople) * 1000) / 10 : 0,
    }));

    // Calcular Crecimiento YoY (Año tras Año) en Períodos Fiscales
    const fiscalPeriodsComparison = fiscalYearsRaw.map((fy: any, index: number) => {
      let growthPct = 0;
      if (index > 0) {
        const prevSales = Number(fiscalYearsRaw[index - 1].totalSales || 0);
        const currSales = Number(fy.totalSales || 0);
        if (prevSales > 0) {
          growthPct = Math.round(((currSales - prevSales) / prevSales) * 1000) / 10;
        }
      }
      return {
        ...fy,
        growthPct,
      };
    });

    // Formatear Comparativa Mensual Agrupada (Ene-Dic) para 2024, 2025, 2026
    const monthlyMatrix: Record<string, Record<string, number>> = {};
    for (let m = 1; m <= 12; m++) {
      const monthKey = String(m).padStart(2, '0');
      const label = MONTH_NAMES[m - 1];
      monthlyMatrix[monthKey] = { label, '2024': 0, '2025': 0, '2026': 0 } as any;
    }

    monthlyRaw.forEach((row: any) => {
      const m = row.month;
      const y = row.year;
      if (monthlyMatrix[m] && (y === '2024' || y === '2025' || y === '2026')) {
        monthlyMatrix[m][y] = Number(row.totalSales || 0);
      }
    });
    const monthlyComparisonByYear = Object.values(monthlyMatrix);

    // Calcular porcentajes de Proveedores
    const sumPurchases = topSuppliersRaw.reduce((sum: number, s: any) => sum + Number(s.totalPurchased || 0), 0);
    const supplierComparison = topSuppliersRaw.map((sup: any) => ({
      ...sup,
      percentage: sumPurchases > 0 ? Math.round((Number(sup.totalPurchased) / sumPurchases) * 1000) / 10 : 0,
    }));

    // Formatear comparación de sucursales
    const sumBranches = (branchComparisonRaw || []).reduce((sum: number, b: any) => sum + Number(b.totalSales || 0), 0);
    const branchComparison = (branchComparisonRaw || []).map((b: any) => ({
      ...b,
      invoiceCount: Number(b.invoiceCount || 0),
      totalSales: Number(b.totalSales || 0),
      averageTicket: Number(b.averageTicket || 0),
      creditSales: Number(b.creditSales || 0),
      cashSales: Number(b.cashSales || 0),
      percentage: sumBranches > 0 ? Math.round((Number(b.totalSales) / sumBranches) * 1000) / 10 : 0,
    }));

    // 17. Analítica de Punto de Pedido y Reposición de Inventario
    const defaultLeadTime = 7;
    const defaultCoverage = 30;
    let criticalCount = 0;
    let reorderCount = 0;
    let optimalCount = 0;
    let totalReplenishmentCost = 0;

    const reorderItems = (reorderRaw || []).map((item: any) => {
      const unitsSold = Number(item.unitsSold || 0);
      const currentStock = Number(item.currentStock || 0);
      const minStock = Number(item.minStock || 5);
      const priceNormal = Number(item.priceNormal || 0);

      const dailyDemand = Math.round((unitsSold / Math.max(1, periodDays)) * 100) / 100;
      const safetyStock = Math.max(minStock, Math.ceil(dailyDemand * 2));
      const reorderPoint = Math.ceil(dailyDemand * defaultLeadTime) + safetyStock;
      const targetStock = Math.ceil(dailyDemand * defaultCoverage) + safetyStock;

      let status: 'CRITICAL' | 'REORDER' | 'OPTIMAL' = 'OPTIMAL';
      let suggestedQty = 0;

      if (currentStock <= minStock || currentStock <= safetyStock) {
        status = 'CRITICAL';
        suggestedQty = Math.max(0, targetStock - currentStock);
        criticalCount++;
      } else if (currentStock <= reorderPoint) {
        status = 'REORDER';
        suggestedQty = Math.max(0, targetStock - currentStock);
        reorderCount++;
      } else {
        status = 'OPTIMAL';
        suggestedQty = 0;
        optimalCount++;
      }

      const estimatedCost = Math.round(suggestedQty * priceNormal * 100) / 100;
      totalReplenishmentCost += estimatedCost;

      return {
        id: item.id,
        sku: item.sku,
        name: item.name,
        categoryName: item.categoryName,
        currentStock,
        minStock,
        unitsSold,
        priceNormal,
        dailyDemand,
        safetyStock,
        reorderPoint,
        targetStock,
        suggestedQty,
        estimatedCost,
        status,
      };
    });

    const reorderAnalytics = {
      periodDays,
      defaultLeadTime,
      defaultCoverage,
      criticalCount,
      reorderCount,
      optimalCount,
      totalReplenishmentCost: Math.round(totalReplenishmentCost * 100) / 100,
      items: reorderItems,
    };

    const branchesList = [
      { id: 'all', code: 'ALL', name: 'Todas las Sucursales', isMain: false },
      ...allBranches,
    ];

    const responsePayload = serializeBigInt({
      period,
      branchId,
      branches: branchesList,
      summary: {
        totalSales: totalSalesNum,
        salesCount: totalSalesCount,
        averageTicket: Math.round(averageTicket * 100) / 100,
        creditSales: Number(salesKpi.creditSales || 0),
        cashSales: Number(salesKpi.cashSales || 0),
        creditSalesPct: totalSalesNum > 0 ? Math.round((Number(salesKpi.creditSales || 0) / totalSalesNum) * 100) : 0,
        totalPurchases: Number(purchasesKpi.totalPurchases || 0),
        purchaseCount: Number(purchasesKpi.count || 0),
        totalReceivable: Number(customersKpi.totalReceivable || 0),
        debtorsCount: Number(customersKpi.debtorsCount || 0),
        totalCustomers: Number(customersKpi.totalCustomers || 0),
        totalCatalogProducts: Number(stockKpi.totalCatalogProducts || 0),
        totalUnitsInStock: Number(stockKpi.totalUnitsInStock || 0),
      },
      salesTrend: trendRaw,
      paymentDistribution: paymentDistributionRaw,
      categoryComparison,
      salespeopleComparison,
      fiscalPeriodsComparison,
      monthlyComparisonByYear,
      supplierComparison,
      branchComparison,
      topProducts: topProductsRaw,
      topCustomers: topCustomersRaw,
      topDebtors: topDebtorsRaw,
      recentCreditMovements: recentCreditMovementsRaw,
      catalogSummary: catalogSummaryRaw,
      reorderAnalytics,
    });

    return NextResponse.json(responsePayload);
  } catch (error) {
    console.error('Error in GET /api/reports:', error);
    return NextResponse.json({ error: 'Error al generar reportes y estadísticas' }, { status: 500 });
  }
}
