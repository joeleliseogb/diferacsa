import { type NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth/session';
import { prisma, withSqliteRetry } from '@/lib/prisma';

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requirePermission(request, 'revocar-sesiones');
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const { id } = await params;
    const updated = await withSqliteRetry(() =>
      prisma.user.update({
        where: { id },
        data: { tokenVersion: { increment: 1 } },
        select: { id: true, name: true, role: true, tokenVersion: true },
      }),
    );

    await prisma.auditLog.create({
      data: {
        userId: auth.session.userId,
        userName: auth.session.name,
        userRole: auth.session.role,
        branchId: auth.session.branchId,
        branchName: auth.session.branchName,
        module: 'Seguridad',
        action: 'SESIONES_REVOCADAS',
        severity: 'SECURITY',
        description: `Se revocaron todas las sesiones activas de ${updated.name} (${updated.role}). Nueva versión de token: ${updated.tokenVersion}.`,
        metadata: JSON.stringify({ targetUserId: updated.id, tokenVersion: updated.tokenVersion }),
      },
    });

    return NextResponse.json({
      success: true,
      userId: updated.id,
      tokenVersion: updated.tokenVersion,
    });
  } catch (error) {
    console.error('Error in POST /api/auth/revoke-sessions/[id]:', error);
    return NextResponse.json(
      { error: 'No se pudo revocar la sesión del usuario.' },
      { status: 500 },
    );
  }
}
