import { type NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { hashSecret } from '@/lib/auth/crypto';
import { isValidRole } from '@/lib/auth/permissions';
import { requirePermission } from '@/lib/auth/session';
import { ensureSqlitePragmas, prisma, withSqliteRetry } from '@/lib/prisma';

const updateUserSchema = z.object({
  name: z.string().trim().min(2),
  username: z.string().trim().min(2).optional(),
  email: z.string().trim().email(),
  role: z.string().refine(isValidRole, 'Rol inválido'),
  branchId: z.string().trim().min(1).default('branch-matriz'),
  branchScope: z.enum(['own_branch', 'all_branches']).optional(),
  isActive: z.boolean().optional(),
  password: z.string().min(4).optional().or(z.literal('')),
  pin: z
    .string()
    .regex(/^\d{4,8}$/, 'El PIN debe tener entre 4 y 8 dígitos')
    .optional()
    .or(z.literal('')),
  baseSalary: z.number().nonnegative().optional(),
  bonusIncentive: z.number().nonnegative().optional(),
  commissionRate: z.number().min(0).max(50).optional(),
  commissionType: z.enum(['sales_total', 'gross_margin']).optional(),
  hiringDate: z.string().optional(),
});

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requirePermission(request, 'gestionar-usuarios');
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    await ensureSqlitePragmas();
    const { id } = await params;
    const u = await prisma.user.findUnique({
      where: { id },
      include: { branch: { select: { id: true, name: true } } },
    });

    if (!u) {
      return NextResponse.json({ error: 'Usuario no encontrado' }, { status: 404 });
    }

    return NextResponse.json({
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
    });
  } catch (error) {
    console.error('Error in GET /api/users/[id]:', error);
    return NextResponse.json({ error: 'Error al consultar usuario' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requirePermission(request, 'gestionar-usuarios');
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const { id } = await params;
    const raw = await request.json();
    const parsed = updateUserSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Datos de usuario inválidos.', details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const data = parsed.data;
    const existing = await prisma.user.findUnique({ where: { id } });

    const username = (data.username || existing?.username || data.name.split(' ')[0])
      .toLowerCase()
      .replace(/[^a-z0-9._-]/g, '_');

    const updateData: Record<string, unknown> = {
      name: data.name,
      role: data.role,
      email: data.email.toLowerCase(),
      branchId: data.branchId,
      ...(data.branchScope ? { branchScope: data.branchScope } : {}),
      ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
      ...(data.password ? { password: hashSecret(data.password) } : {}),
      ...(data.pin ? { pin: hashSecret(data.pin) } : {}),
    };

    // Si desactivan el usuario o le cambian el rol/contraseña, incrementar tokenVersion para revocar sesiones viejas
    if (
      existing &&
      (data.isActive === false || data.role !== existing.role || Boolean(data.password))
    ) {
      updateData.tokenVersion = { increment: 1 };
    }

    // Solo usuarios con privilegio RRHH pueden tocar salarios/comisiones
    const canEditHr =
      auth.session.role === 'Admin' ||
      auth.session.permissions.includes('gestionar-salarios-comisiones');
    if (canEditHr) {
      if (data.baseSalary !== undefined) updateData.baseSalary = data.baseSalary;
      if (data.bonusIncentive !== undefined) updateData.bonusIncentive = data.bonusIncentive;
      if (data.commissionRate !== undefined) updateData.commissionRate = data.commissionRate;
      if (data.commissionType !== undefined) updateData.commissionType = data.commissionType;
      if (data.hiringDate) updateData.hiringDate = new Date(data.hiringDate);
    }

    const saved = await withSqliteRetry(() =>
      existing
        ? prisma.user.update({
            where: { id },
            data: updateData,
            include: { branch: { select: { id: true, name: true } } },
          })
        : prisma.user.create({
            data: {
              id,
              username,
              name: data.name,
              email: data.email.toLowerCase(),
              role: data.role,
              branchId: data.branchId,
              branchScope: data.branchScope || 'own_branch',
              isActive: data.isActive ?? true,
              password: hashSecret(data.password || 'Diferacsa2026!'),
              pin: hashSecret(data.pin || '4321'),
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
        action: existing ? 'USUARIO_ACTUALIZADO' : 'USUARIO_CREADO',
        severity: 'SECURITY',
        description: `Cuenta ${existing ? 'actualizada' : 'creada'}: ${saved.name} — Rol: ${saved.role}, Sucursal: ${saved.branch?.name || saved.branchId}, Activo: ${saved.isActive ? 'Sí' : 'No'}.`,
        metadata: JSON.stringify({
          targetUserId: saved.id,
          role: saved.role,
          branchId: saved.branchId,
          branchScope: saved.branchScope,
          isActive: saved.isActive,
        }),
      },
    });

    return NextResponse.json({
      id: saved.id,
      username: saved.username,
      name: saved.name,
      email: saved.email,
      role: saved.role,
      branchId: saved.branchId,
      branchName: saved.branch?.name || 'Casa Matriz',
      branchScope: saved.branchScope,
      isActive: saved.isActive,
      tokenVersion: saved.tokenVersion,
    });
  } catch (error) {
    console.error('Error in PUT /api/users/[id]:', error);
    return NextResponse.json({ error: 'Error al actualizar usuario' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requirePermission(request, 'gestionar-usuarios');
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const { id } = await params;
    if (id === auth.session.userId) {
      return NextResponse.json(
        { error: 'No puedes eliminar tu propia cuenta activa.' },
        { status: 400 },
      );
    }

    const deleted = await withSqliteRetry(() =>
      prisma.user.delete({
        where: { id },
        select: { id: true, name: true, role: true },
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
        action: 'USUARIO_ELIMINADO',
        severity: 'CRITICAL',
        description: `Usuario eliminado: ${deleted.name} (${deleted.role}).`,
        metadata: JSON.stringify({ targetUserId: deleted.id }),
      },
    });

    return NextResponse.json({ message: 'Usuario eliminado' });
  } catch (error) {
    console.error('Error in DELETE /api/users/[id]:', error);
    return NextResponse.json({ error: 'Error al eliminar usuario' }, { status: 500 });
  }
}
