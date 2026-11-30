import { type NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { isValidPermission } from '@/lib/auth/permissions';
import { getServerSession, verifySupervisorPin } from '@/lib/auth/session';

const verifySchema = z.object({
  supervisorId: z.string().trim().min(1),
  pin: z.string().trim().min(4).max(12),
  requiredPermission: z.string().optional(),
});

export async function POST(request: NextRequest) {
  const session = await getServerSession(request);
  if (!session) {
    return NextResponse.json({ error: 'Sesión requerida.' }, { status: 401 });
  }

  try {
    const raw = await request.json();
    const parsed = verifySchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Se requiere supervisorId y PIN válido.' },
        { status: 400 },
      );
    }

    const perm =
      parsed.data.requiredPermission && isValidPermission(parsed.data.requiredPermission)
        ? parsed.data.requiredPermission
        : 'autorizar-venta-sin-stock';

    const result = await verifySupervisorPin(parsed.data.supervisorId, parsed.data.pin, perm);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json({
      authorized: true,
      supervisorId: parsed.data.supervisorId,
      supervisorName: result.supervisorName,
      supervisorRole: result.supervisorRole,
    });
  } catch (error) {
    console.error('Error in POST /api/auth/verify-supervisor:', error);
    return NextResponse.json(
      { error: 'Error al validar autorización de supervisor.' },
      { status: 500 },
    );
  }
}
