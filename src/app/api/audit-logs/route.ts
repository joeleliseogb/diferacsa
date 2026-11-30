import { type NextRequest, NextResponse } from 'next/server';
import { getServerSession, requirePermission } from '@/lib/auth/session';
import { ensureSqlitePragmas, prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  // Cierre definitivo de M1: denegar por defecto si no existe sesión válida con permiso ver-auditoria
  const auth = await requirePermission(request, 'ver-auditoria');
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    await ensureSqlitePragmas();
    const { searchParams } = new URL(request.url);
    const branchId = searchParams.get('branchId');
    const userId = searchParams.get('userId');
    const moduleFilter = searchParams.get('module');
    const severity = searchParams.get('severity');
    const search = searchParams.get('search');
    const limit = Math.min(
      Math.max(Number.parseInt(searchParams.get('limit') || '100', 10) || 100, 1),
      500,
    );

    const where: Record<string, unknown> = {};

    if (auth.session.branchScope === 'own_branch') {
      where.branchId = auth.session.branchId;
    } else if (branchId && branchId !== 'all') {
      where.branchId = branchId;
    }

    if (userId && userId !== 'all') {
      where.userId = userId;
    }
    if (moduleFilter && moduleFilter !== 'all') {
      where.module = moduleFilter;
    }
    if (severity && severity !== 'all') {
      where.severity = severity;
    }
    if (search && search.trim() !== '') {
      where.OR = [
        { description: { contains: search } },
        { action: { contains: search } },
        { userName: { contains: search } },
        { terminalName: { contains: search } },
      ];
    }

    const [items, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        orderBy: { timestamp: 'desc' },
        take: limit,
      }),
      prisma.auditLog.count({ where }),
    ]);

    return NextResponse.json({
      items,
      total,
      filters: {
        branchId: branchId || 'all',
        userId: userId || 'all',
        module: moduleFilter || 'all',
        severity: severity || 'all',
      },
    });
  } catch (error) {
    console.error('Error in GET /api/audit-logs:', error);
    return NextResponse.json(
      { error: 'Error al consultar bitácora de auditoría' },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  const session = await getServerSession(request);
  if (!session) {
    return NextResponse.json(
      { error: 'No autenticado: se requiere sesión activa para registrar eventos de auditoría.' },
      { status: 401 },
    );
  }

  try {
    const body = await request.json();
    if (!body.action || !body.module || !body.description) {
      return NextResponse.json({ error: 'Campos obligatorios incompletos' }, { status: 400 });
    }

    const newLog = await prisma.auditLog.create({
      data: {
        userId: session.userId,
        userName: session.name,
        userRole: session.role,
        branchId: body.branchId || session.branchId,
        branchName: body.branchName || session.branchName,
        terminalId: body.terminalId || null,
        terminalName: body.terminalName || null,
        deviceId: body.deviceId || null,
        module: String(body.module),
        action: String(body.action),
        severity: String(body.severity || 'INFO'),
        description: String(body.description),
        metadata: body.metadata
          ? typeof body.metadata === 'string'
            ? body.metadata
            : JSON.stringify(body.metadata)
          : null,
        authorizedBy: body.authorizedBy || null,
      },
    });

    return NextResponse.json(newLog, { status: 201 });
  } catch (error) {
    console.error('Error in POST /api/audit-logs:', error);
    return NextResponse.json({ error: 'Error al registrar evento de auditoría' }, { status: 500 });
  }
}
