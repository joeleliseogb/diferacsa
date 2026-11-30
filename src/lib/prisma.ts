import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  sqliteInitPromise: Promise<void> | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

/**
 * Inicializa de forma determinista los PRAGMAs críticos de SQLite WAL antes de
 * ejecutar operaciones críticas (previene deadlocks SQLITE_BUSY y garantiza FKs).
 */
export function ensureSqlitePragmas(): Promise<void> {
  if (!globalForPrisma.sqliteInitPromise) {
    globalForPrisma.sqliteInitPromise = (async () => {
      await prisma.$queryRawUnsafe('PRAGMA journal_mode = WAL;');
      await prisma.$queryRawUnsafe('PRAGMA synchronous = NORMAL;');
      await prisma.$queryRawUnsafe('PRAGMA busy_timeout = 10000;');
      await prisma.$queryRawUnsafe('PRAGMA foreign_keys = ON;');
      await prisma.$queryRawUnsafe('PRAGMA cache_size = -64000;');
      await prisma.$queryRawUnsafe('PRAGMA temp_store = MEMORY;');
    })().catch((err) => {
      globalForPrisma.sqliteInitPromise = undefined;
      throw err;
    });
  }
  return globalForPrisma.sqliteInitPromise;
}

function isRetryableSqliteError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const err = error as { code?: string; message?: string };
  const msg = String(err.message || '');
  return (
    err.code === 'P2034' ||
    err.code === 'P2028' ||
    msg.includes('SQLITE_BUSY') ||
    msg.includes('database is locked') ||
    msg.includes('write conflict')
  );
}

/**
 * Ejecuta una operación o transacción crítica en SQLite con reintentos acotados
 * ante colisiones transitorias de escritura concurrente (P2034 / SQLITE_BUSY).
 */
export async function withSqliteRetry<T>(operation: () => Promise<T>, maxRetries = 4): Promise<T> {
  await ensureSqlitePragmas();
  const delays = [25, 75, 150, 300, 500];

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await operation();
    } catch (error) {
      if (!isRetryableSqliteError(error) || attempt === maxRetries) {
        throw error;
      }
      const waitMs = delays[Math.min(attempt, delays.length - 1)] + Math.floor(Math.random() * 25);
      await new Promise((resolve) => setTimeout(resolve, waitMs));
    }
  }

  throw new Error('Error inesperado en withSqliteRetry');
}
