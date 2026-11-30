import { type NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  checkRateLimit,
  clearRateLimit,
  hashSecret,
  isHashedSecret,
  recordFailedAttempt,
  verifySecret,
} from '@/lib/auth/crypto';
import { isValidRole } from '@/lib/auth/permissions';
import {
  attachSessionCookie,
  getRolePermissionsFromDb,
  signSessionToken,
} from '@/lib/auth/session';
import { ensureSqlitePragmas, prisma } from '@/lib/prisma';

const loginSchema = z.discriminatedUnion('mode', [
  z.object({
    mode: z.literal('password'),
    identifier: z.string().trim().min(1),
    password: z.string().min(1),
  }),
  z.object({
    mode: z.literal('pin'),
    userId: z.string().trim().min(1),
    pin: z.string().trim().min(4).max(12),
  }),
]);

export async function POST(request: NextRequest) {
  try {
    const raw = await request.json();
    const parsed = loginSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Credenciales incompletas o con formato inválido.' },
        { status: 400 },
      );
    }

    await ensureSqlitePragmas();
    const input = parsed.data;
    const rateKey =
      input.mode === 'password'
        ? `login:pw:${input.identifier.toLowerCase()}`
        : `login:pin:${input.userId}`;

    const rate = checkRateLimit(rateKey);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Demasiados intentos fallidos. Espera ${rate.retryAfterSec} segundos.` },
        { status: 429 },
      );
    }

    let dbUser = null;
    if (input.mode === 'password') {
      const q = input.identifier.trim().toLowerCase();
      const candidates = await prisma.user.findMany({
        include: { branch: { select: { id: true, name: true } } },
      });
      dbUser =
        candidates.find(
          (u) =>
            u.email.toLowerCase() === q ||
            u.username.toLowerCase() === q ||
            u.name.toLowerCase() === q ||
            (q === 'admin' && u.role === 'Admin'),
        ) || null;
    } else {
      dbUser = await prisma.user.findUnique({
        where: { id: input.userId },
        include: { branch: { select: { id: true, name: true } } },
      });
    }

    if (!dbUser?.isActive || !isValidRole(dbUser.role)) {
      recordFailedAttempt(rateKey);
      return NextResponse.json({ error: 'Usuario o credenciales incorrectas.' }, { status: 401 });
    }

    const secretToCheck = input.mode === 'password' ? input.password : input.pin;
    const storedSecret = input.mode === 'password' ? dbUser.password : dbUser.pin;
    const isValid = verifySecret(secretToCheck, storedSecret);

    if (!isValid) {
      recordFailedAttempt(rateKey);
      return NextResponse.json({ error: 'Usuario o credenciales incorrectas.' }, { status: 401 });
    }

    clearRateLimit(rateKey);

    // Auto-upgrade a scrypt si algún registro llegó en texto plano
    if (!isHashedSecret(storedSecret)) {
      await prisma.user.update({
        where: { id: dbUser.id },
        data:
          input.mode === 'password'
            ? { password: hashSecret(secretToCheck) }
            : { pin: hashSecret(secretToCheck) },
      });
    }

    const permissions = await getRolePermissionsFromDb(dbUser.role);
    const branchScope =
      dbUser.branchScope === 'all_branches' || permissions.includes('ver-todas-sucursales')
        ? 'all_branches'
        : 'own_branch';

    const token = signSessionToken({
      userId: dbUser.id,
      role: dbUser.role,
      branchId: dbUser.branchId,
      branchScope,
      tokenVersion: dbUser.tokenVersion,
    });

    const response = NextResponse.json({
      user: {
        id: dbUser.id,
        username: dbUser.username,
        name: dbUser.name,
        email: dbUser.email,
        role: dbUser.role,
        branchId: dbUser.branchId,
        branchName: dbUser.branch?.name || 'Casa Matriz',
        branchScope,
        isActive: dbUser.isActive,
      },
      permissions,
    });

    attachSessionCookie(response, token);
    return response;
  } catch (error) {
    console.error('Error in POST /api/auth/login:', error);
    return NextResponse.json({ error: 'Error interno al iniciar sesión.' }, { status: 500 });
  }
}
