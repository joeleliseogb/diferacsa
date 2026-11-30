import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { logAuditEvent } from '@/lib/audit-service';

export async function GET(request: NextRequest) {
  try {
    const startTime = performance.now();
    // Benchmark de lectura en SQLite
    const count = await prisma.user.count();
    const readLatency = parseFloat((performance.now() - startTime).toFixed(2));

    // Consultar PRAGMAs actuales
    const journalModeRes: any[] = await prisma.$queryRawUnsafe('PRAGMA journal_mode;');
    const journalMode = journalModeRes[0]?.journal_mode || 'unknown';

    const syncRes: any[] = await prisma.$queryRawUnsafe('PRAGMA synchronous;');
    const synchronous = syncRes[0]?.synchronous?.toString() || 'unknown';

    const cacheRes: any[] = await prisma.$queryRawUnsafe('PRAGMA cache_size;');
    const cacheSize = Math.abs(Number(cacheRes[0]?.cache_size || 0));
    const cacheMb = cacheSize >= 1000 ? (cacheSize / 1024).toFixed(1) : (cacheSize * 4 / 1024).toFixed(1);

    const mmapRes: any[] = await prisma.$queryRawUnsafe('PRAGMA mmap_size;');
    const mmapMb = (Number(mmapRes[0]?.mmap_size || 0) / (1024 * 1024)).toFixed(0);

    // Métricas de memoria de Node.js
    const memory = process.memoryUsage();
    const heapUsedMb = (memory.heapUsed / (1024 * 1024)).toFixed(1);
    const heapTotalMb = (memory.heapTotal / (1024 * 1024)).toFixed(1);
    const rssMb = (memory.rss / (1024 * 1024)).toFixed(1);

    // Contadores de registros del sistema
    const [totalUsers, totalAudit] = await Promise.all([
      prisma.user.count().catch(() => 0),
      prisma.auditLog.count().catch(() => 0),
    ]);

    const isOptimized = journalMode === 'wal' && readLatency < 15;

    return NextResponse.json({
      status: isOptimized ? 'optimal' : 'acceptable',
      latencyMs: readLatency,
      database: {
        engine: 'SQLite 3 (Prisma ORM)',
        journalMode,
        synchronousMode: synchronous === '1' ? 'NORMAL (Recomendado)' : synchronous === '2' ? 'FULL' : synchronous,
        cacheSizeMb: `${cacheMb} MB`,
        mmapMb: `${mmapMb} MB`,
        totalUsers,
        totalAuditLogs: totalAudit,
        walActive: journalMode === 'wal',
      },
      memory: {
        heapUsed: `${heapUsedMb} MB`,
        heapTotal: `${heapTotalMb} MB`,
        rss: `${rssMb} MB`,
      },
      recommendations: !isOptimized
        ? ['Ejecutar optimización Turbo para activar WAL y caché de 64MB']
        : ['El sistema está operando a máxima velocidad con lectura concurrente WAL'],
    });
  } catch (error: any) {
    console.error('Error in GET /api/performance:', error);
    return NextResponse.json({ error: error.message || 'Error al obtener métricas' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const action = body.action || 'turbo_optimize';
    const userName = body.userName || 'Administrador';
    const userRole = body.userRole || 'Admin';

    const t0 = performance.now();

    if (action === 'turbo_optimize') {
      // 1. Activar WAL, sincronización normal, caché 64MB y mmap
      await prisma.$queryRawUnsafe('PRAGMA journal_mode = WAL;');
      await prisma.$queryRawUnsafe('PRAGMA synchronous = NORMAL;');
      await prisma.$queryRawUnsafe('PRAGMA cache_size = -64000;');
      await prisma.$queryRawUnsafe('PRAGMA temp_store = MEMORY;');
      await prisma.$queryRawUnsafe('PRAGMA mmap_size = 268435456;');
      await prisma.$queryRawUnsafe('PRAGMA optimize;');

      // 2. Compactación y análisis estadístico
      await prisma.$queryRawUnsafe('ANALYZE;');
      await prisma.$queryRawUnsafe('VACUUM;');

      const durationMs = parseFloat((performance.now() - t0).toFixed(2));

      // Medir latencia resultante
      const testStart = performance.now();
      await prisma.user.findFirst();
      const newLatency = parseFloat((performance.now() - testStart).toFixed(2));

      return NextResponse.json({
        success: true,
        action: 'turbo_optimize',
        message: `Optimización Turbo completada en ${durationMs} ms. Motor SQLite en WAL mode con 64MB de caché y compactación VACUUM finalizada.`,
        durationMs,
        newLatencyMs: newLatency,
        journalMode: 'wal',
        cacheSize: '64 MB',
      });
    }

    if (action === 'benchmark') {
      const iterations = 50;
      const b0 = performance.now();
      for (let i = 0; i < iterations; i++) {
        await prisma.user.findFirst({ select: { id: true } });
      }
      const totalTime = performance.now() - b0;
      const avgMs = parseFloat((totalTime / iterations).toFixed(3));

      return NextResponse.json({
        success: true,
        action: 'benchmark',
        iterations,
        totalTimeMs: parseFloat(totalTime.toFixed(2)),
        avgQueryTimeMs: avgMs,
        speedRating: avgMs < 1 ? 'Ultra Rápido (Sub-milisegundo)' : avgMs < 5 ? 'Muy Rápido' : 'Normal',
      });
    }

    return NextResponse.json({ error: 'Acción no reconocida' }, { status: 400 });
  } catch (error: any) {
    console.error('Error in POST /api/performance:', error);
    return NextResponse.json({ error: error.message || 'Error al ejecutar optimización' }, { status: 500 });
  }
}
