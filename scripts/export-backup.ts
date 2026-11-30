/**
 * Exporta un respaldo completo y consistente de la base de datos SQLite (BD + WAL)
 * usando el mismo motor que el botón "Exportar Backup" de /settings/maintenance.
 *
 * Uso:  npx tsx scripts/export-backup.ts [carpetaDestino]
 * Por defecto guarda en ./backups (carpeta excluida de Git).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { createHotSqliteBackup } from '../src/lib/backup-service';
import { prisma } from '../src/lib/prisma';

async function main(): Promise<void> {
  const outDir = path.resolve(process.argv[2] ?? 'backups');
  mkdirSync(outDir, { recursive: true });

  const artifact = await createHotSqliteBackup();
  const outFile = path.join(outDir, artifact.filename);
  writeFileSync(outFile, artifact.gzipBuffer);
  writeFileSync(`${outFile}.sha256`, `${artifact.sha256}  ${artifact.filename}\n`);

  await prisma.auditLog.create({
    data: {
      userId: 'system-cli',
      userName: 'Exportación CLI',
      userRole: 'Admin',
      module: 'Mantenimiento',
      action: 'BACKUP_BD_EXPORTADO',
      severity: 'WARNING',
      description: `Backup SQLite exportado por CLI (${artifact.filename}).`,
      metadata: JSON.stringify({
        filename: artifact.filename,
        rawSizeBytes: artifact.rawSizeBytes,
        compressedSizeBytes: artifact.compressedSizeBytes,
        sha256: artifact.sha256,
      }),
    },
  });

  console.log(
    JSON.stringify(
      {
        file: outFile,
        rawMB: (artifact.rawSizeBytes / 1048576).toFixed(2),
        compressedMB: (artifact.compressedSizeBytes / 1048576).toFixed(2),
        sha256: artifact.sha256,
      },
      null,
      2,
    ),
  );
}

main()
  .catch((error: unknown) => {
    console.error('Error exportando backup:', error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
