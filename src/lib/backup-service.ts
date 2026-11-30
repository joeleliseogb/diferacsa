import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { PrismaClient } from '@prisma/client';
import { ensureSqlitePragmas, prisma } from '@/lib/prisma';

const SQLITE_MAGIC = Buffer.from('SQLite format 3\0', 'utf8');
const REQUIRED_TABLES = ['User', 'Branch', 'Warehouse', 'Product', 'Customer', 'Invoice'];

export function resolveLiveDatabasePath(): string {
  const url = process.env.DATABASE_URL || 'file:./diferacsa.db';
  const cleaned = url.replace(/^file:/, '').split('?')[0];
  if (path.isAbsolute(cleaned)) return cleaned;
  // Prisma resuelve rutas relativas de SQLite respecto a ./prisma/
  const prismaRelative = path.resolve(process.cwd(), 'prisma', cleaned);
  if (fs.existsSync(prismaRelative)) return prismaRelative;
  return path.resolve(process.cwd(), cleaned);
}

export interface DatabaseBackupStatus {
  dbPath: string;
  dbSizeBytes: number;
  walSizeBytes: number;
  shmSizeBytes: number;
  totalSizeBytes: number;
  journalMode: string;
  integrityCheck: string;
  counts: {
    companies: number;
    branches: number;
    warehouses: number;
    users: number;
    products: number;
    customers: number;
    suppliers: number;
    invoices: number;
    purchases: number;
    auditLogs: number;
  };
  backupsCount: number;
  checkedAt: string;
}

export async function getDatabaseBackupStatus(): Promise<DatabaseBackupStatus> {
  await ensureSqlitePragmas();
  const dbPath = resolveLiveDatabasePath();
  const walPath = `${dbPath}-wal`;
  const shmPath = `${dbPath}-shm`;

  const dbSizeBytes = fs.existsSync(dbPath) ? fs.statSync(dbPath).size : 0;
  const walSizeBytes = fs.existsSync(walPath) ? fs.statSync(walPath).size : 0;
  const shmSizeBytes = fs.existsSync(shmPath) ? fs.statSync(shmPath).size : 0;

  const [modeRows, integrityRows] = await Promise.all([
    prisma.$queryRawUnsafe<Array<{ journal_mode: string }>>('PRAGMA journal_mode;'),
    prisma.$queryRawUnsafe<Array<{ quick_check: string }>>('PRAGMA quick_check;'),
  ]);

  const [
    companies,
    branches,
    warehouses,
    users,
    products,
    customers,
    suppliers,
    invoices,
    purchases,
    auditLogs,
  ] = await Promise.all([
    prisma.company.count(),
    prisma.branch.count(),
    prisma.warehouse.count(),
    prisma.user.count(),
    prisma.product.count(),
    prisma.customer.count(),
    prisma.supplier.count(),
    prisma.invoice.count(),
    prisma.purchase.count(),
    prisma.auditLog.count(),
  ]);

  const backupsDir = path.resolve(process.cwd(), 'backups');
  const backupsCount = fs.existsSync(backupsDir)
    ? fs.readdirSync(backupsDir).filter((f) => f.endsWith('.db') || f.endsWith('.db.gz')).length
    : 0;

  return {
    dbPath: path.relative(process.cwd(), dbPath),
    dbSizeBytes,
    walSizeBytes,
    shmSizeBytes,
    totalSizeBytes: dbSizeBytes + walSizeBytes + shmSizeBytes,
    journalMode: modeRows[0]?.journal_mode || 'unknown',
    integrityCheck: integrityRows[0]?.quick_check || 'unknown',
    counts: {
      companies,
      branches,
      warehouses,
      users,
      products,
      customers,
      suppliers,
      invoices,
      purchases,
      auditLogs,
    },
    backupsCount,
    checkedAt: new Date().toISOString(),
  };
}

export interface GeneratedBackupArtifact {
  filename: string;
  gzipBuffer: Buffer;
  rawSizeBytes: number;
  compressedSizeBytes: number;
  sha256: string;
}

/**
 * Crea un respaldo consolidado y consistente en caliente mediante `VACUUM INTO`
 * (fusiona la BD principal + archivo WAL sin detener Next.js), verifica integridad
 * y lo comprime en gzip con checksum SHA-256.
 */
export async function createHotSqliteBackup(): Promise<GeneratedBackupArtifact> {
  await ensureSqlitePragmas();
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'diferacsa-backup-'));
  const snapshotPath = path.join(tmpDir, `diferacsa_backup_${stamp}.db`);

  try {
    const escapedPath = snapshotPath.replace(/'/g, "''");
    await prisma.$executeRawUnsafe(`VACUUM INTO '${escapedPath}';`);

    // Verificar el snapshot con un cliente aislado antes de entregarlo
    const verifyClient = new PrismaClient({
      datasources: { db: { url: `file:${snapshotPath}` } },
    });
    try {
      const check =
        await verifyClient.$queryRawUnsafe<Array<{ integrity_check: string }>>(
          'PRAGMA integrity_check;',
        );
      if (check[0]?.integrity_check !== 'ok') {
        throw new Error(
          `El respaldo generado no pasó PRAGMA integrity_check: ${JSON.stringify(check)}`,
        );
      }
    } finally {
      await verifyClient.$disconnect();
    }

    const rawBuffer = fs.readFileSync(snapshotPath);
    const gzipBuffer = zlib.gzipSync(rawBuffer, { level: 6 });
    const sha256 = crypto.createHash('sha256').update(gzipBuffer).digest('hex');

    return {
      filename: `diferacsa_backup_${stamp}.db.gz`,
      gzipBuffer,
      rawSizeBytes: rawBuffer.length,
      compressedSizeBytes: gzipBuffer.length,
      sha256,
    };
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

export interface RestoreBackupResult {
  restoredSizeBytes: number;
  safetyBackupPath: string;
  verifiedTables: string[];
  sha256: string;
}

/**
 * Restaura la base de datos SQLite desde un archivo `.db` o `.db.gz` previamente validado.
 * Garantiza:
 * 1. Magic bytes de SQLite 3 válidos.
 * 2. PRAGMA integrity_check === 'ok'.
 * 3. Presencia de todas las tablas core del ERP.
 * 4. Respaldo de emergencia automático previo a la sustitución.
 */
export async function restoreSqliteBackup(
  uploadedBytes: Buffer,
  originalFilename: string,
): Promise<RestoreBackupResult> {
  if (!uploadedBytes || uploadedBytes.length < 100) {
    throw new Error('El archivo de respaldo está vacío o es demasiado pequeño.');
  }

  const sha256 = crypto.createHash('sha256').update(uploadedBytes).digest('hex');
  const isGzip =
    originalFilename.toLowerCase().endsWith('.gz') ||
    (uploadedBytes[0] === 0x1f && uploadedBytes[1] === 0x8b);

  let rawDbBuffer: Buffer;
  try {
    rawDbBuffer = isGzip ? zlib.gunzipSync(uploadedBytes) : uploadedBytes;
  } catch {
    throw new Error('No se pudo descomprimir el archivo .gz. Verifica que no esté corrupto.');
  }

  if (rawDbBuffer.length < 16 || !rawDbBuffer.subarray(0, 16).equals(SQLITE_MAGIC)) {
    throw new Error('El archivo subido no es una base de datos SQLite 3 válida.');
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'diferacsa-restore-'));
  const candidatePath = path.join(tmpDir, 'candidate.db');

  try {
    fs.writeFileSync(candidatePath, rawDbBuffer);

    const validator = new PrismaClient({
      datasources: { db: { url: `file:${candidatePath}` } },
    });

    let verifiedTables: string[] = [];
    try {
      const integrity =
        await validator.$queryRawUnsafe<Array<{ integrity_check: string }>>(
          'PRAGMA integrity_check;',
        );
      if (integrity[0]?.integrity_check !== 'ok') {
        throw new Error('El archivo SQLite falló PRAGMA integrity_check y fue rechazado.');
      }

      const tableRows = await validator.$queryRawUnsafe<Array<{ name: string }>>(
        "SELECT name FROM sqlite_master WHERE type = 'table';",
      );
      const tableSet = new Set(tableRows.map((r) => r.name));
      const missing = REQUIRED_TABLES.filter((t) => !tableSet.has(t));
      if (missing.length > 0) {
        throw new Error(
          `La base de datos no corresponde a Diferacsa ERP. Faltan tablas: ${missing.join(', ')}`,
        );
      }
      verifiedTables = REQUIRED_TABLES;
    } finally {
      await validator.$disconnect();
    }

    // Respaldo de emergencia automático antes de tocar la BD viva
    const backupsDir = path.resolve(process.cwd(), 'backups');
    fs.mkdirSync(backupsDir, { recursive: true });
    const safetyFilename = `diferacsa_pre_restore_${new Date().toISOString().replace(/[:.]/g, '-')}.db`;
    const safetyFullPath = path.join(backupsDir, safetyFilename);
    const escapedSafety = safetyFullPath.replace(/'/g, "''");
    await prisma.$executeRawUnsafe(`VACUUM INTO '${escapedSafety}';`);

    // Desconectar Prisma, sustituir archivo principal y limpiar WAL/SHM antiguos
    const liveDbPath = resolveLiveDatabasePath();
    await prisma.$disconnect();

    for (const suffix of ['-wal', '-shm']) {
      const sidecar = `${liveDbPath}${suffix}`;
      if (fs.existsSync(sidecar)) {
        fs.rmSync(sidecar, { force: true });
      }
    }

    fs.copyFileSync(candidatePath, liveDbPath);

    // Reconectar y re-aplicar PRAGMAs WAL
    await prisma.$connect();
    await prisma.$queryRawUnsafe('PRAGMA journal_mode = WAL;');
    await prisma.$queryRawUnsafe('PRAGMA synchronous = NORMAL;');
    await prisma.$queryRawUnsafe('PRAGMA busy_timeout = 10000;');
    await prisma.$queryRawUnsafe('PRAGMA foreign_keys = ON;');

    return {
      restoredSizeBytes: rawDbBuffer.length,
      safetyBackupPath: path.relative(process.cwd(), safetyFullPath),
      verifiedTables,
      sha256,
    };
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}
