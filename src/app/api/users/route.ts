import { type NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { hashSecret } from '@/lib/auth/crypto';
import { isValidRole } from '@/lib/auth/permissions';
import { getServerSession, requirePermission } from '@/lib/auth/session';
import { ensureSqlitePragmas, prisma, withSqliteRetry } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

const createUserSchema = z.object({
  id: z.string().trim().min(1).optional(),
  name: z.string().trim().min(2),
  username: z.string().trim().min(2).optional(),
  email: z.string().trim().email(),
  role: z.string().refine(isValidRole, 'Rol inválido'),
  branchId: z.string().trim().min(1).default('branch-matriz'),
  branchScope: z.enum(['own_branch', 'all_branches']).default('own_branch'),
  isActive: z.boolean().default(true),
  password: z.string().min(4),
  pin: z.string().regex(/^\d{4,8}$/, 'El PIN debe tener entre 4 y 8 dígitos'),
});

export async function GET(request: NextRequest) {
  try {
    await ensureSqlitePragmas();
    const { searchParams } = new URL(request.url);
    const branchId = searchParams.get('branchId');
    const session = await getServerSession(request);
    const canViewHr =
      session?.role === 'Admin' ||
      Boolean(session?.permissions.includes('ver-rrhh-nomina')) ||
      Boolean(session?.permissions.includes('gestionar-salarios-comisiones'));

    const whereClause: Record<string, unknown> = {};
    if (branchId && branchId !== 'all') {
      whereClause.branchId = branchId;
    }

    const users = await prisma.user.findMany({
      where: whereClause,
      include: {
        branch: {
          select: { id: true, name: true, code: true },
        },
      },
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
    });

    // JAMÁS devolver password ni pin en ninguna respuesta HTTP
    const formatted = users.map((u) => ({
      id: u.id,
      name: u.name,
      username: u.username,
      email: u.email,
      role: u.role,
      branchId: u.branchId,
      branchName: u.branch?.name || 'Casa Matriz',
      branchScope: u.branchScope,
      isActive: u.isActive,
      tokenVersion: u.tokenVersion,
      ...(canViewHr
        ? {
            baseSalary: u.baseSalary ?? 3650.0,
            bonusIncentive: u.bonusIncentive ?? 250.0,
            commissionRate: u.commissionRate ?? 1.5,
            commissionType: u.commissionType ?? 'sales_total',
            hiringDate: u.hiringDate
              ? u.hiringDate.toISOString().split('T')[0]
              : u.createdAt.toISOString().split('T')[0],
          }
        : {}),
    }));

    return NextResponse.json({ items: formatted, total: formatted.length });
  } catch (error) {
    console.error('Error in GET /api/users:', error);
    return NextResponse.json({ error: 'Error al consultar usuarios' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await requirePermission(request, 'gestionar-usuarios');
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const raw = await request.json();
    const parsed = createUserSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Datos de usuario inválidos.', details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const data = parsed.data;
    const id = data.id || `usr-${Date.now()}`;
    const username = (data.username || data.name.split(' ')[0])
      .toLowerCase()
      .replace(/[^a-z0-9._-]/g, '_');

    const created = await withSqliteRetry(() =>
      prisma.user.create({
        data: {
          id,
          username,
          name: data.name,
          email: data.email.toLowerCase(),
          role: data.role,
          branchId: data.branchId,
          branchScope: data.branchScope,
          isActive: data.isActive,
          password: hashSecret(data.password),
          pin: hashSecret(data.pin),
        },
        include: { branch: { select: { id: true, name: true } } },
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
        action: 'USUARIO_CREADO',
        severity: 'SECURITY',
        description: `Usuario creado: ${created.name} (${created.role}) en ${created.branch?.name || created.branchId}.`,
        metadata: JSON.stringify({
          targetUserId: created.id,
          role: created.role,
          branchId: created.branchId,
        }),
      },
    });

    return NextResponse.json(
      {
        id: created.id,
        username: created.username,
        name: created.name,
        email: created.email,
        role: created.role,
        branchId: created.branchId,
        branchName: created.branch?.name || 'Casa Matriz',
        branchScope: created.branchScope,
        isActive: created.isActive,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error('Error in POST /api/users:', error);
    return NextResponse.json({ error: 'Error al crear usuario' }, { status: 500 });
  }
}
