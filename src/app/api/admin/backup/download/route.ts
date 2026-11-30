import { type NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth/session';
import { createHotSqliteBackup } from '@/lib/backup-service';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const auth = await requirePermission(request, 'exportar-backup-bd');
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const artifact = await createHotSqliteBackup();

    await prisma.auditLog.create({
      data: {
        userId: auth.session.userId,
        userName: auth.session.name,
        userRole: auth.session.role,
        branchId: auth.session.branchId,
        branchName: auth.session.branchName,
        module: 'Mantenimiento',
        action: 'BACKUP_BD_EXPORTADO',
        severity: 'WARNING',
        description: `Backup SQLite en caliente exportado (${artifact.filename}, ${(artifact.compressedSizeBytes / (1024 * 1024)).toFixed(2)} MB comprimidos).`,
        metadata: JSON.stringify({
          filename: artifact.filename,
          rawSizeBytes: artifact.rawSizeBytes,
          compressedSizeBytes: artifact.compressedSizeBytes,
          sha256: artifact.sha256,
        }),
      },
    });

    return new NextResponse(new Uint8Array(artifact.gzipBuffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/gzip',
        'Content-Disposition': `attachment; filename="${artifact.filename}"`,
        'Content-Length': String(artifact.compressedSizeBytes),
        'X-Backup-Sha256': artifact.sha256,
        'X-Backup-Raw-Bytes': String(artifact.rawSizeBytes),
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.error('Error in GET /api/admin/backup/download:', error);
    return NextResponse.json(
      { error: 'Error al generar el respaldo consolidado de la base de datos.' },
      { status: 500 },
    );
  }
}
