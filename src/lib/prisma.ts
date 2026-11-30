import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  sqliteOptimized: boolean | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  });

if (!globalForPrisma.sqliteOptimized) {
  globalForPrisma.sqliteOptimized = true;
  (async () => {
    try {
      await prisma.$queryRawUnsafe('PRAGMA journal_mode = WAL;');
      await prisma.$queryRawUnsafe('PRAGMA synchronous = NORMAL;');
      await prisma.$queryRawUnsafe('PRAGMA cache_size = -64000;');
      await prisma.$queryRawUnsafe('PRAGMA temp_store = MEMORY;');
      await prisma.$queryRawUnsafe('PRAGMA mmap_size = 268435456;');
    } catch {
      // Ignorar si el motor ya está configurado
    }
  })();
}

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;
