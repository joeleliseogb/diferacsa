import { type NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth/session';
import { getDatabaseBackupStatus } from '@/lib/backup-service';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const auth = await requirePermission(request, 'exportar-backup-bd');
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const status = await getDatabaseBackupStatus();
    return NextResponse.json(status);
  } catch (error) {
    console.error('Error in GET /api/admin/backup/status:', error);
    return NextResponse.json(
      { error: 'No se pudo consultar el estado de la base de datos.' },
      { status: 500 },
    );
  }
}
