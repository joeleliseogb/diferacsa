import { type NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  allPermissions,
  isValidPermission,
  isValidRole,
  type Permission,
} from '@/lib/auth/permissions';
import { getFullPermissionsMatrixFromDb, requirePermission } from '@/lib/auth/session';
import { prisma, withSqliteRetry } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

const updateRolePermissionsSchema = z.object({
  role: z.string().min(1),
  permissions: z.array(z.string()),
});

export async function GET() {
  try {
    const permissionsByRole = await getFullPermissionsMatrixFromDb();
    return NextResponse.json({ permissionsByRole });
  } catch (error) {
    console.error('Error in GET /api/permissions:', error);
    return NextResponse.json(
      { error: 'Error al consultar la matriz de roles y permisos.' },
      { status: 500 },
    );
  }
}

export async function PUT(request: NextRequest) {
  const auth = await requirePermission(request, 'gestionar-usuarios');
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const raw = await request.json();
    const parsed = updateRolePermissionsSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Formato inválido: se requiere role y lista de permissions.' },
        { status: 400 },
      );
    }

    const { role, permissions } = parsed.data;
    if (!isValidRole(role)) {
      return NextResponse.json({ error: `Rol desconocido: ${role}` }, { status: 400 });
    }

    if (role === 'Admin') {
      return NextResponse.json(
        { error: 'El rol Admin mantiene privilegios absolutos y no puede restringirse.' },
        { status: 403 },
      );
    }

    const grantedSet = new Set<Permission>(
      permissions.filter((p): p is Permission => isValidPermission(p)),
    );

    // Solo Admin puede otorgar restaurar-backup-bd a otro rol
    if (auth.session.role !== 'Admin') {
      grantedSet.delete('restaurar-backup-bd');
    }

    await withSqliteRetry(() =>
      prisma.$transaction(async (tx) => {
        for (const perm of allPermissions) {
          const granted = grantedSet.has(perm);
          await tx.rolePermission.upsert({
            where: { role_permission: { role, permission: perm } },
            create: { role, permission: perm, granted },
            update: { granted },
          });
        }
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
        action: 'PERMISOS_ROL_ACTUALIZADOS',
        severity: 'SECURITY',
        description: `Matriz de privilegios actualizada para el rol "${role}" (${grantedSet.size}/${allPermissions.length} permisos activos).`,
        metadata: JSON.stringify({ role, grantedCount: grantedSet.size }),
      },
    });

    const permissionsByRole = await getFullPermissionsMatrixFromDb();
    return NextResponse.json({ success: true, permissionsByRole });
  } catch (error) {
    console.error('Error in PUT /api/permissions:', error);
    return NextResponse.json(
      { error: 'Error al guardar la matriz de privilegios.' },
      { status: 500 },
    );
  }
}
