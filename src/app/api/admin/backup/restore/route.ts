import { type NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth/session';
import { restoreSqliteBackup } from '@/lib/backup-service';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const auth = await requirePermission(request, 'restaurar-backup-bd');
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const formData = await request.formData();
    const file = formData.get('file');

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: 'Se requiere adjuntar un archivo de respaldo (.db o .db.gz).' },
        { status: 400 },
      );
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    const result = await restoreSqliteBackup(bytes, file.name);

    await prisma.auditLog.create({
      data: {
        userId: auth.session.userId,
        userName: auth.session.name,
        userRole: auth.session.role,
        branchId: auth.session.branchId,
        branchName: auth.session.branchName,
        module: 'Mantenimiento',
        action: 'BACKUP_BD_RESTAURADO',
        severity: 'CRITICAL',
        description: `Base de datos restaurada desde "${file.name}". Respaldo previo guardado en ${result.safetyBackupPath}.`,
        metadata: JSON.stringify({
          filename: file.name,
          restoredSizeBytes: result.restoredSizeBytes,
          safetyBackupPath: result.safetyBackupPath,
          sha256: result.sha256,
        }),
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Base de datos restaurada y verificada correctamente.',
      ...result,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Error al restaurar la base de datos.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
