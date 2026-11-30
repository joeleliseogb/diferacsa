'use client';

export {
  ALL_ROLES,
  allPermissions,
  defaultPermissionsByRole,
  type Permission,
  type PermissionMeta,
  permissionDefinitions,
  permissionModulesOrder,
  type UserRole,
} from './auth/permissions';

import { defaultPermissionsByRole, type Permission, type UserRole } from './auth/permissions';

let cachedMatrix: Record<UserRole, Permission[]> | null = null;
let cachedAt = 0;
const CACHE_TTL_MS = 15_000;

export function invalidatePermissionsCache(): void {
  cachedMatrix = null;
  cachedAt = 0;
}

export async function fetchPermissionsMatrix(
  force = false,
): Promise<Record<UserRole, Permission[]>> {
  const now = Date.now();
  if (!force && cachedMatrix && now - cachedAt < CACHE_TTL_MS) {
    return cachedMatrix;
  }

  try {
    const res = await fetch('/api/permissions', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      if (data.permissionsByRole) {
        cachedMatrix = data.permissionsByRole as Record<UserRole, Permission[]>;
        cachedAt = now;
        return cachedMatrix;
      }
    }
  } catch {
    // fallback al catálogo base si falla la red temporalmente
  }

  return defaultPermissionsByRole;
}

export async function saveRolePermissions(
  role: UserRole,
  permissions: Permission[],
): Promise<Record<UserRole, Permission[]>> {
  const res = await fetch('/api/permissions', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ role, permissions }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'No se pudieron guardar los permisos del rol.');
  }

  cachedMatrix = data.permissionsByRole as Record<UserRole, Permission[]>;
  cachedAt = Date.now();

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('permissions-updated'));
  }

  return cachedMatrix;
}

export async function getPermissionsForRole(role: UserRole): Promise<Permission[]> {
  const matrix = await fetchPermissionsMatrix();
  return matrix[role] || defaultPermissionsByRole[role] || [];
}

export async function hasPermission(role: UserRole, permission: Permission): Promise<boolean> {
  if (role === 'Admin') return true;
  const perms = await getPermissionsForRole(role);
  return perms.includes(permission);
}
