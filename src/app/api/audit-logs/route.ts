import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const userRole = request.headers.get('x-user-role') || searchParams.get('role');
    if (userRole && !['Admin', 'Gerente General', 'Director General'].includes(userRole)) {
      return NextResponse.json({ error: 'Acceso denegado: Bitácora reservada para rol Administrador' }, { status: 403 });
    }

    const branchId = searchParams.get('branchId');
    const userId = searchParams.get('userId');
    const moduleFilter = searchParams.get('module');
    const severity = searchParams.get('severity');
    const search = searchParams.get('search');
    const limit = parseInt(searchParams.get('limit') || '100', 10);

    const where: any = {};

    if (branchId && branchId !== 'all') {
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

    const items = await prisma.auditLog.findMany({
      where,
      orderBy: { timestamp: 'desc' },
      take: limit,
    });

    const total = await prisma.auditLog.count({ where });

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
    return NextResponse.json({ error: 'Error al consultar bitácora de auditoría' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    if (!body.userName || !body.action || !body.module || !body.description) {
      return NextResponse.json({ error: 'Campos obligatorios incompletos' }, { status: 400 });
    }

    const newLog = await prisma.auditLog.create({
      data: {
        userId: body.userId || null,
        userName: body.userName,
        userRole: body.userRole || 'Vendedor',
        branchId: body.branchId || 'branch-matriz',
        branchName: body.branchName || 'Casa Matriz',
        terminalId: body.terminalId || null,
        terminalName: body.terminalName || null,
        deviceId: body.deviceId || null,
        module: body.module,
        action: body.action,
        severity: body.severity || 'INFO',
        description: body.description,
        metadata: body.metadata ? (typeof body.metadata === 'string' ? body.metadata : JSON.stringify(body.metadata)) : null,
        authorizedBy: body.authorizedBy || null,
      },
    });

    return NextResponse.json(newLog, { status: 201 });
  } catch (error) {
    console.error('Error in POST /api/audit-logs:', error);
    return NextResponse.json({ error: 'Error al registrar evento de auditoría' }, { status: 500 });
  }
}
