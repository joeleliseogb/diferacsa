'use client';

import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/context/auth-context';
import {
  getPermissionsForRole,
  invalidatePermissionsCache,
  type Permission,
} from '@/lib/auth-service';
import type { UserRole } from '@/lib/user-service';

export function usePermissions() {
  const { user, loading: authLoading } = useAuth();
  const role: UserRole | null = user?.role ?? null;
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const fetchPermissions = useCallback(async () => {
    if (!role) {
      setPermissions([]);
      setLoading(false);
      return;
    }
    try {
      const perms = await getPermissionsForRole(role);
      setPermissions(perms);
    } catch {
      setPermissions([]);
    } finally {
      setLoading(false);
    }
  }, [role]);

  useEffect(() => {
    if (authLoading) return;
    fetchPermissions();

    const handlePermissionsUpdated = () => {
      invalidatePermissionsCache();
      fetchPermissions();
    };

    window.addEventListener('permissions-updated', handlePermissionsUpdated);
    window.addEventListener('storage', handlePermissionsUpdated);

    return () => {
      window.removeEventListener('permissions-updated', handlePermissionsUpdated);
      window.removeEventListener('storage', handlePermissionsUpdated);
    };
  }, [authLoading, fetchPermissions]);

  const isAdmin = role === 'Admin';
  const isSupervisor =
    isAdmin ||
    role === 'Gerente General' ||
    role === 'Gerente de Ventas' ||
    role === 'Gerente de Almacen' ||
    role === 'Jefe de Bodega';

  const hasPermission = useCallback(
    (permission: Permission): boolean => {
      if (!role) return false;
      if (isAdmin) return true;
      return permissions.includes(permission);
    },
    [isAdmin, permissions, role],
  );

  const hasAnyPermission = useCallback(
    (perms: Permission[]): boolean => {
      if (!role) return false;
      if (isAdmin) return true;
      return perms.some((p) => permissions.includes(p));
    },
    [isAdmin, permissions, role],
  );

  const hasAllPermissions = useCallback(
    (perms: Permission[]): boolean => {
      if (!role) return false;
      if (isAdmin) return true;
      return perms.every((p) => permissions.includes(p));
    },
    [isAdmin, permissions, role],
  );

  return {
    role: role ?? ('Vendedor' as UserRole),
    permissions,
    hasPermission,
    hasAnyPermission,
    hasAllPermissions,
    loading: authLoading || loading,
    isAdmin,
    isSupervisor,
    reloadPermissions: fetchPermissions,
  };
}
