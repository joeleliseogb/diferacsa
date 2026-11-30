#!/usr/bin/env node
/**
 * Migración Aditiva Segura (Etapa C1) para SQLite WAL (103 MB+).
 * - CERO rebuilds destructivos de tablas existentes (`redefine_tables`).
 * - Idempotente (seguro de ejecutar varias veces).
 * - Siembra Company, RolePermission y migra el 100% de passwords/PINs a scrypt.
 * - Valida PRAGMA integrity_check y PRAGMA foreign_key_check al finalizar.
 */
import crypto from 'node:crypto';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';

const dbArg = process.argv.find((a) => a.startsWith('--db='));
if (dbArg) {
  const rawPath = dbArg.slice('--db='.length);
  const absPath = path.resolve(process.cwd(), rawPath);
  process.env.DATABASE_URL = `file:${absPath}?connection_limit=1`;
}

const prisma = new PrismaClient();

const HASH_PREFIX = 'scrypt$v1$';
function hashSecret(plainText) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(plainText).trim(), salt, 64, { N: 16384, r: 8, p: 1 });
  return `${HASH_PREFIX}${salt}$${derived.toString('hex')}`;
}

async function getColumns(tableName) {
  const rows = await prisma.$queryRawUnsafe(`PRAGMA table_info("${tableName}");`);
  return new Set(rows.map((r) => r.name));
}

async function addColumnIfMissing(tableName, colName, colDef) {
  const cols = await getColumns(tableName);
  if (!cols.has(colName)) {
    await prisma.$executeRawUnsafe(`ALTER TABLE "${tableName}" ADD COLUMN "${colName}" ${colDef};`);
    console.log(`  + ${tableName}.${colName}`);
  }
}

async function main() {
  console.log(`\n🔧 Iniciando migración aditiva C1 sobre: ${process.env.DATABASE_URL}`);
  await prisma.$queryRawUnsafe('PRAGMA journal_mode = WAL;');
  await prisma.$queryRawUnsafe('PRAGMA busy_timeout = 10000;');
  await prisma.$queryRawUnsafe('PRAGMA foreign_keys = ON;');

  // 1. Tablas nuevas (100% aditivas)
  console.log('1) Creando tablas nuevas si no existen...');
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "Company" (
      "id" TEXT NOT NULL PRIMARY KEY,
      "code" TEXT NOT NULL,
      "legalName" TEXT NOT NULL,
      "tradeName" TEXT NOT NULL,
      "taxId" TEXT NOT NULL,
      "ivaAffiliation" TEXT NOT NULL DEFAULT 'GEN',
      "fraseTipo" TEXT NOT NULL DEFAULT '1',
      "fraseEscenario" TEXT NOT NULL DEFAULT '2',
      "currency" TEXT NOT NULL DEFAULT 'GTQ',
      "fiscalProvider" TEXT NOT NULL DEFAULT 'DIGIFACT_GT',
      "fiscalEnv" TEXT NOT NULL DEFAULT 'test',
      "credentialAlias" TEXT NOT NULL DEFAULT 'DIGIFACT_DEFAULT',
      "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);
  await prisma.$executeRawUnsafe(
    'CREATE UNIQUE INDEX IF NOT EXISTS "Company_code_key" ON "Company"("code");',
  );

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "FiscalDocument" (
      "id" TEXT NOT NULL PRIMARY KEY,
      "companyId" TEXT NOT NULL,
      "branchId" TEXT NOT NULL,
      "invoiceId" TEXT,
      "creditNoteId" TEXT,
      "docType" TEXT NOT NULL,
      "status" TEXT NOT NULL,
      "internalReference" TEXT NOT NULL,
      "contingencyAccessNo" TEXT,
      "satUuid" TEXT,
      "satSerie" TEXT,
      "satSerial" TEXT,
      "satCertifiedAt" DATETIME,
      "satAckStatus" TEXT,
      "satFcid" TEXT,
      "issuerTaxId" TEXT NOT NULL,
      "establishmentNumber" INTEGER NOT NULL,
      "receiverTaxId" TEXT NOT NULL,
      "receiverIdType" TEXT NOT NULL DEFAULT 'NIT',
      "receiverName" TEXT NOT NULL,
      "currency" TEXT NOT NULL DEFAULT 'GTQ',
      "subtotal" TEXT NOT NULL,
      "ivaAmount" TEXT NOT NULL,
      "totalAmount" TEXT NOT NULL,
      "originSatUuid" TEXT,
      "cancellationReason" TEXT,
      "cancelledAt" DATETIME,
      "xmlPath" TEXT,
      "xmlSha256" TEXT,
      "cancelXmlPath" TEXT,
      "cancelXmlSha256" TEXT,
      "lastError" TEXT,
      "retryCount" INTEGER NOT NULL DEFAULT 0,
      "nextRetryAt" DATETIME,
      "lockedUntil" DATETIME,
      "issuedAt" DATETIME NOT NULL,
      "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT "FiscalDocument_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
      CONSTRAINT "FiscalDocument_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
      CONSTRAINT "FiscalDocument_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Invoice" ("id") ON DELETE SET NULL ON UPDATE CASCADE
    );
  `);
  await prisma.$executeRawUnsafe(
    'CREATE UNIQUE INDEX IF NOT EXISTS "FiscalDocument_internalReference_key" ON "FiscalDocument"("internalReference");',
  );
  await prisma.$executeRawUnsafe(
    'CREATE UNIQUE INDEX IF NOT EXISTS "FiscalDocument_satUuid_key" ON "FiscalDocument"("satUuid");',
  );
  await prisma.$executeRawUnsafe(
    'CREATE UNIQUE INDEX IF NOT EXISTS "FiscalDocument_issuerTaxId_contingencyAccessNo_key" ON "FiscalDocument"("issuerTaxId", "contingencyAccessNo");',
  );
  await prisma.$executeRawUnsafe(
    'CREATE INDEX IF NOT EXISTS "FiscalDocument_invoiceId_idx" ON "FiscalDocument"("invoiceId");',
  );
  await prisma.$executeRawUnsafe(
    'CREATE INDEX IF NOT EXISTS "FiscalDocument_status_nextRetryAt_lockedUntil_idx" ON "FiscalDocument"("status", "nextRetryAt", "lockedUntil");',
  );
  await prisma.$executeRawUnsafe(
    'CREATE INDEX IF NOT EXISTS "FiscalDocument_branchId_issuedAt_idx" ON "FiscalDocument"("branchId", "issuedAt");',
  );

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "InventoryMove" (
      "id" TEXT NOT NULL PRIMARY KEY,
      "idempotencyKey" TEXT NOT NULL,
      "branchId" TEXT NOT NULL,
      "warehouseId" TEXT NOT NULL,
      "productId" TEXT NOT NULL,
      "moveType" TEXT NOT NULL,
      "quantityDelta" REAL NOT NULL,
      "stockBefore" REAL NOT NULL,
      "stockAfter" REAL NOT NULL,
      "unitCost" TEXT NOT NULL DEFAULT '0.000000',
      "referenceType" TEXT NOT NULL,
      "referenceId" TEXT NOT NULL,
      "userId" TEXT,
      "authorizedBy" TEXT,
      "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT "InventoryMove_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
      CONSTRAINT "InventoryMove_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "Warehouse" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
      CONSTRAINT "InventoryMove_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
      CONSTRAINT "InventoryMove_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
    );
  `);
  await prisma.$executeRawUnsafe(
    'CREATE UNIQUE INDEX IF NOT EXISTS "InventoryMove_idempotencyKey_key" ON "InventoryMove"("idempotencyKey");',
  );
  await prisma.$executeRawUnsafe(
    'CREATE INDEX IF NOT EXISTS "InventoryMove_productId_warehouseId_createdAt_idx" ON "InventoryMove"("productId", "warehouseId", "createdAt");',
  );
  await prisma.$executeRawUnsafe(
    'CREATE INDEX IF NOT EXISTS "InventoryMove_referenceType_referenceId_idx" ON "InventoryMove"("referenceType", "referenceId");',
  );

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "StockTransferItem" (
      "id" TEXT NOT NULL PRIMARY KEY,
      "transferId" TEXT NOT NULL,
      "productId" TEXT NOT NULL,
      "fromWarehouseId" TEXT NOT NULL,
      "toWarehouseId" TEXT NOT NULL,
      "quantitySent" REAL NOT NULL,
      "quantityReceived" REAL NOT NULL DEFAULT 0,
      "unitCost" TEXT NOT NULL DEFAULT '0.000000',
      CONSTRAINT "StockTransferItem_transferId_fkey" FOREIGN KEY ("transferId") REFERENCES "StockTransfer" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
      CONSTRAINT "StockTransferItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
      CONSTRAINT "StockTransferItem_fromWarehouseId_fkey" FOREIGN KEY ("fromWarehouseId") REFERENCES "Warehouse" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
      CONSTRAINT "StockTransferItem_toWarehouseId_fkey" FOREIGN KEY ("toWarehouseId") REFERENCES "Warehouse" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
    );
  `);
  await prisma.$executeRawUnsafe(
    'CREATE INDEX IF NOT EXISTS "StockTransferItem_transferId_idx" ON "StockTransferItem"("transferId");',
  );
  await prisma.$executeRawUnsafe(
    'CREATE INDEX IF NOT EXISTS "StockTransferItem_productId_idx" ON "StockTransferItem"("productId");',
  );

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "RolePermission" (
      "id" TEXT NOT NULL PRIMARY KEY,
      "role" TEXT NOT NULL,
      "permission" TEXT NOT NULL,
      "granted" BOOLEAN NOT NULL DEFAULT true,
      "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);
  await prisma.$executeRawUnsafe(
    'CREATE UNIQUE INDEX IF NOT EXISTS "RolePermission_role_permission_key" ON "RolePermission"("role", "permission");',
  );
  await prisma.$executeRawUnsafe(
    'CREATE INDEX IF NOT EXISTS "RolePermission_role_idx" ON "RolePermission"("role");',
  );

  // 2. Columnas aditivas en tablas existentes (sin rebuilds)
  console.log('2) Agregando columnas aditivas en tablas existentes...');
  await addColumnIfMissing('Branch', 'companyId', 'TEXT');
  await addColumnIfMissing('Branch', 'satEstablishmentNumber', 'INTEGER NOT NULL DEFAULT 1');
  await addColumnIfMissing('Branch', 'fiscalAddress', 'TEXT');
  await addColumnIfMissing('Branch', 'postalCode', 'TEXT');
  await addColumnIfMissing('Branch', 'municipality', 'TEXT');
  await addColumnIfMissing('Branch', 'department', 'TEXT');
  await addColumnIfMissing('Branch', 'defaultInvoiceSeries', 'TEXT');

  await addColumnIfMissing('Product', 'averageCost', "TEXT NOT NULL DEFAULT '0.000000'");
  await addColumnIfMissing('Product', 'lastPurchaseCost', 'TEXT');
  await addColumnIfMissing('Product', 'lastPurchaseDate', 'DATETIME');
  await addColumnIfMissing('Product', 'leadTimeDays', 'INTEGER');

  await addColumnIfMissing('Invoice', 'idempotencyKey', 'TEXT');
  await addColumnIfMissing('Invoice', 'warehouseId', 'TEXT');
  await addColumnIfMissing('Invoice', 'sellerId', 'TEXT');
  await addColumnIfMissing('Invoice', 'sellerName', 'TEXT');
  await addColumnIfMissing('Invoice', 'closerId', 'TEXT');
  await addColumnIfMissing('Invoice', 'closerName', 'TEXT');
  await addColumnIfMissing('Invoice', 'commissionPolicy', 'TEXT');
  await addColumnIfMissing('Invoice', 'originatorCommission', "TEXT NOT NULL DEFAULT '0.00'");
  await addColumnIfMissing('Invoice', 'closerCommission', "TEXT NOT NULL DEFAULT '0.00'");
  await prisma.$executeRawUnsafe(
    'CREATE UNIQUE INDEX IF NOT EXISTS "Invoice_idempotencyKey_key" ON "Invoice"("idempotencyKey");',
  );

  await addColumnIfMissing('User', 'branchScope', "TEXT NOT NULL DEFAULT 'own_branch'");
  await addColumnIfMissing('User', 'isActive', 'BOOLEAN NOT NULL DEFAULT true');
  await addColumnIfMissing('User', 'tokenVersion', 'INTEGER NOT NULL DEFAULT 1');

  // 3. Seed de Company default y vínculo a Branch existentes
  console.log('3) Sembrando empresa default y vinculando sucursales...');
  const companyId = 'company-diferacsa';
  await prisma.$executeRawUnsafe(
    `INSERT OR IGNORE INTO "Company" ("id", "code", "legalName", "tradeName", "taxId", "ivaAffiliation", "fraseTipo", "fraseEscenario", "currency", "fiscalProvider", "fiscalEnv", "credentialAlias", "createdAt", "updatedAt")
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);`,
    companyId,
    'DIFERACSA',
    'FERRETERIA Y DISTRIBUIDORA DIFERACSA, S.A.',
    'Diferacsa - Ferretería González',
    process.env.DIGIFACT_NIT || '97649570',
    'GEN',
    '1',
    '2',
    'GTQ',
    'DIGIFACT_GT',
    process.env.DIGIFACT_ENV || 'test',
    'DIGIFACT_DEFAULT',
  );

  await prisma.$executeRawUnsafe(
    `UPDATE "Branch" SET "companyId" = ? WHERE "companyId" IS NULL;`,
    companyId,
  );
  await prisma.$executeRawUnsafe(
    `UPDATE "Branch" SET "satEstablishmentNumber" = 1, "defaultInvoiceSeries" = COALESCE("defaultInvoiceSeries", 'FACA'), "postalCode" = COALESCE("postalCode", '12001'), "municipality" = COALESCE("municipality", 'Tacaná'), "department" = COALESCE("department", 'San Marcos') WHERE "id" = 'branch-matriz';`,
  );
  await prisma.$executeRawUnsafe(
    `UPDATE "Branch" SET "satEstablishmentNumber" = 2, "defaultInvoiceSeries" = COALESCE("defaultInvoiceSeries", 'FACB'), "postalCode" = COALESCE("postalCode", '12001'), "municipality" = COALESCE("municipality", 'Tacaná'), "department" = COALESCE("department", 'San Marcos') WHERE "id" = 'branch-sucursal-2';`,
  );

  // 4. Hardening one-shot de TODOS los usuarios (scrypt para passwords y PINs + branchScope)
  console.log('4) Hasheando contraseñas y PINs legados con scrypt...');
  const allBranchesRoles = new Set([
    'Admin',
    'Gerente General',
    'Gerente de Ventas',
    'Gerente de Compras',
    'Gerente de Almacen',
    'Contable',
  ]);
  const users = await prisma.$queryRawUnsafe(
    'SELECT "id", "role", "password", "pin", "branchScope" FROM "User";',
  );
  let hashedCount = 0;
  for (const u of users) {
    const newPassword =
      typeof u.password === 'string' && u.password.startsWith(HASH_PREFIX)
        ? u.password
        : hashSecret(u.password || 'admin');
    const newPin =
      typeof u.pin === 'string' && u.pin.startsWith(HASH_PREFIX)
        ? u.pin
        : hashSecret(u.pin || '1234');
    const targetScope = allBranchesRoles.has(u.role)
      ? 'all_branches'
      : u.branchScope || 'own_branch';

    if (newPassword !== u.password || newPin !== u.pin || targetScope !== u.branchScope) {
      await prisma.$executeRawUnsafe(
        'UPDATE "User" SET "password" = ?, "pin" = ?, "branchScope" = ?, "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = ?;',
        newPassword,
        newPin,
        targetScope,
        u.id,
      );
      hashedCount++;
    }
  }
  console.log(
    `  ✓ ${hashedCount}/${users.length} usuario(s) actualizados con scrypt y branchScope.`,
  );

  // 5. Verificación de integridad de SQLite
  console.log('5) Verificando integridad referencial y física de SQLite...');
  const integrity = await prisma.$queryRawUnsafe('PRAGMA integrity_check;');
  const integrityVal = integrity[0]?.integrity_check;
  if (integrityVal !== 'ok') {
    throw new Error(`PRAGMA integrity_check falló: ${JSON.stringify(integrity)}`);
  }

  const fkErrors = await prisma.$queryRawUnsafe('PRAGMA foreign_key_check;');
  if (Array.isArray(fkErrors) && fkErrors.length > 0) {
    console.warn(
      `⚠️ Se detectaron ${fkErrors.length} referencias legadas en PRAGMA foreign_key_check (se reportan sin corromper datos).`,
    );
  } else {
    console.log('  ✓ PRAGMA foreign_key_check: 0 errores.');
  }
  console.log(`  ✓ PRAGMA integrity_check: ${integrityVal}`);
  console.log('✅ Migración aditiva C1 completada exitosamente.\n');
}

main()
  .catch((err) => {
    console.error('❌ Error en migración C1:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
