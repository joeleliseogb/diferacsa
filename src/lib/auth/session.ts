import crypto from 'node:crypto';
import type { NextRequest, NextResponse } from 'next/server';
import { ensureSqlitePragmas, prisma } from '@/lib/prisma';
import { checkRateLimit, clearRateLimit, recordFailedAttempt, verifySecret } from './crypto';
import {
  ALL_ROLES,
  allPermissions,
  defaultPermissionsByRole,
  isValidRole,
  type Permission,
  type UserRole,
} from './permissions';

export const SESSION_COOKIE_NAME = 'diferacsa_session';
const SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 horas por turno laboral

export interface SessionPayload {
  userId: string;
  role: UserRole;
  branchId: string;
  branchScope: 'own_branch' | 'all_branches';
  tokenVersion: number;
  exp: number;
}

export interface AuthenticatedSession {
  userId: string;
  username: string;
  name: string;
  email: string;
  role: UserRole;
  branchId: string;
  branchName: string;
  branchScope: 'own_branch' | 'all_branches';
  tokenVersion: number;
  permissions: Permission[];
}

function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (secret && secret.length >= 16) return secret;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('SESSION_SECRET obligatorio en producción (mínimo 16 caracteres)');
  }
  // Secreto determinista solo para entorno de desarrollo/test local si no hay .env.local
  return 'diferacsa-dev-local-session-secret-do-not-use-in-prod';
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input).toString('base64url');
}

function base64UrlDecode(input: string): string {
  return Buffer.from(input, 'base64url').toString('utf8');
}

export function signSessionToken(
  payload: Omit<SessionPayload, 'exp'>,
  ttlSeconds = SESSION_TTL_SECONDS,
): string {
  const fullPayload: SessionPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = base64UrlEncode(JSON.stringify(fullPayload));
  const sig = crypto.createHmac('sha256', getSessionSecret()).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string | undefined | null): SessionPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');

  const a = Buffer.from(providedSig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(base64UrlDecode(encoded)) as SessionPayload;
    if (!parsed.userId || !parsed.role || !parsed.exp) return null;
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    if (!isValidRole(parsed.role)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function attachSessionCookie(response: NextResponse, token: string): void {
  response.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: token,
    httpOnly: true,
    sameSite: 'lax',
    secure:
      process.env.NODE_ENV === 'production' && process.env.ALLOW_INSECURE_LOCAL_COOKIE !== 'true',
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  });
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: '',
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
}

/**
 * Obtiene la lista efectiva de permisos de un rol desde SQLite (`RolePermission`),
 * cayendo al catálogo oficial por defecto si la tabla aún no fue sembrada para ese rol.
 */
export async function getRolePermissionsFromDb(role: UserRole): Promise<Permission[]> {
  if (role === 'Admin') {
    return [...allPermissions];
  }

  await ensureSqlitePragmas();
  const rows = await prisma.rolePermission.findMany({
    where: { role },
    select: { permission: true, granted: true },
  });

  if (rows.length === 0) {
    return [...(defaultPermissionsByRole[role] || [])];
  }

  const allowedSet = new Set<string>(allPermissions);
  return rows
    .filter((r) => r.granted && allowedSet.has(r.permission))
    .map((r) => r.permission as Permission);
}

/**
 * Carga la matriz completa de roles y permisos desde SQLite.
 */
export async function getFullPermissionsMatrixFromDb(): Promise<Record<UserRole, Permission[]>> {
  await ensureSqlitePragmas();
  const rows = await prisma.rolePermission.findMany({
    select: { role: true, permission: true, granted: true },
  });

  const byRole = new Map<string, Permission[]>();
  const validPermSet = new Set<string>(allPermissions);

  for (const row of rows) {
    if (!row.granted || !validPermSet.has(row.permission)) continue;
    const list = byRole.get(row.role) ?? [];
    list.push(row.permission as Permission);
    byRole.set(row.role, list);
  }

  const result = {} as Record<UserRole, Permission[]>;
  for (const role of ALL_ROLES) {
    if (role === 'Admin') {
      result[role] = [...allPermissions];
    } else if (byRole.has(role)) {
      result[role] = byRole.get(role) ?? [];
    } else {
      result[role] = [...(defaultPermissionsByRole[role] || [])];
    }
  }
  return result;
}

/**
 * Valida la sesión firmada del servidor contra el usuario vivo en SQLite
 * (verifica `isActive` y `tokenVersion` para revocación inmediata).
 */
export async function getServerSession(request: NextRequest): Promise<AuthenticatedSession | null> {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const payload = verifySessionToken(token);
  if (!payload) return null;

  await ensureSqlitePragmas();
  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    include: { branch: { select: { id: true, name: true } } },
  });

  if (!user?.isActive) return null;
  if (user.tokenVersion !== payload.tokenVersion) return null;
  if (!isValidRole(user.role)) return null;

  const permissions = await getRolePermissionsFromDb(user.role);
  const branchScope =
    user.branchScope === 'all_branches' || permissions.includes('ver-todas-sucursales')
      ? 'all_branches'
      : 'own_branch';

  return {
    userId: user.id,
    username: user.username,
    name: user.name,
    email: user.email,
    role: user.role,
    branchId: user.branchId,
    branchName: user.branch?.name || 'Casa Matriz',
    branchScope,
    tokenVersion: user.tokenVersion,
    permissions,
  };
}

export type AuthGuardResult =
  | { ok: true; session: AuthenticatedSession }
  | { ok: false; status: 401 | 403; error: string };

/**
 * Guardia RBAC obligatoria en servidor: DENIEGA por defecto si falta sesión o permiso.
 */
export async function requirePermission(
  request: NextRequest,
  permission: Permission,
): Promise<AuthGuardResult> {
  const session = await getServerSession(request);
  if (!session) {
    return {
      ok: false,
      status: 401,
      error: 'No autenticado: inicia sesión para acceder a este recurso.',
    };
  }

  if (session.role === 'Admin' || session.permissions.includes(permission)) {
    return { ok: true, session };
  }

  return {
    ok: false,
    status: 403,
    error: `Acceso denegado: tu rol (${session.role}) no tiene el privilegio "${permission}".`,
  };
}

export async function requireAnyPermission(
  request: NextRequest,
  permissions: Permission[],
): Promise<AuthGuardResult> {
  const session = await getServerSession(request);
  if (!session) {
    return {
      ok: false,
      status: 401,
      error: 'No autenticado: inicia sesión para acceder a este recurso.',
    };
  }

  if (session.role === 'Admin' || permissions.some((p) => session.permissions.includes(p))) {
    return { ok: true, session };
  }

  return {
    ok: false,
    status: 403,
    error: `Acceso denegado para el rol (${session.role}).`,
  };
}

/**
 * Verifica el PIN de un supervisor explícito (`supervisorId`) con rate-limiting
 * (5 intentos fallidos / 15 min) y comparación en tiempo constante (`timingSafeEqual`).
 */
export async function verifySupervisorPin(
  supervisorId: string,
  pin: string,
  requiredPermission: Permission = 'autorizar-venta-sin-stock',
): Promise<
  | { ok: true; supervisorName: string; supervisorRole: UserRole }
  | { ok: false; status: number; error: string }
> {
  const rateKey = `sup-pin:${supervisorId}`;
  const limit = checkRateLimit(rateKey);
  if (!limit.allowed) {
    return {
      ok: false,
      status: 429,
      error: `Demasiados intentos fallidos de PIN. Intenta nuevamente en ${limit.retryAfterSec} segundos.`,
    };
  }

  await ensureSqlitePragmas();
  const supervisor = await prisma.user.findUnique({
    where: { id: supervisorId },
  });

  if (!supervisor?.isActive || !isValidRole(supervisor.role)) {
    recordFailedAttempt(rateKey);
    return { ok: false, status: 401, error: 'Supervisor inválido o inactivo.' };
  }

  const perms = await getRolePermissionsFromDb(supervisor.role);
  if (supervisor.role !== 'Admin' && !perms.includes(requiredPermission)) {
    return {
      ok: false,
      status: 403,
      error: `El usuario ${supervisor.name} (${supervisor.role}) no tiene privilegio para esta autorización.`,
    };
  }

  const valid = verifySecret(pin, supervisor.pin);
  if (!valid) {
    const attempt = recordFailedAttempt(rateKey);
    return {
      ok: false,
      status: 401,
      error: attempt.blocked
        ? 'PIN incorrecto. Autorización bloqueada por 15 minutos.'
        : `PIN incorrecto. Intentos restantes: ${attempt.remaining}.`,
    };
  }

  clearRateLimit(rateKey);
  return {
    ok: true,
    supervisorName: supervisor.name,
    supervisorRole: supervisor.role,
  };
}
