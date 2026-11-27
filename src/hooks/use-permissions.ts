'use client';

import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/context/auth-context';
import { getPermissionsForRole, type Permission } from '@/lib/auth-service';
import type { UserRole } from '@/lib/user-service';

export function usePermissions() {
  const { user } = useAuth();
  const role: UserRole = user?.role || 'Admin';
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const fetchPermissions = useCallback(async () => {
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
    fetchPermissions();

    const handlePermissionsUpdated = () => {
      fetchPermissions();
    };

    window.addEventListener('permissions-updated', handlePermissionsUpdated);
    window.addEventListener('storage', handlePermissionsUpdated);

    return () => {
      window.removeEventListener('permissions-updated', handlePermissionsUpdated);
      window.removeEventListener('storage', handlePermissionsUpdated);
    };
  }, [fetchPermissions]);

  const isAdmin = role === 'Admin' || role === 'Gerente General';
  const isSupervisor = isAdmin || role === 'Gerente de Ventas' || role === 'Gerente de Almacen' || role === 'Jefe de Bodega';

  const hasPermission = useCallback((permission: Permission): boolean => {
    if (isAdmin) return true;
    return permissions.includes(permission);
  }, [isAdmin, permissions]);

  const hasAnyPermission = useCallback((perms: Permission[]): boolean => {
    if (isAdmin) return true;
    return perms.some(p => permissions.includes(p));
  }, [isAdmin, permissions]);

  const hasAllPermissions = useCallback((perms: Permission[]): boolean => {
    if (isAdmin) return true;
    return perms.every(p => permissions.includes(p));
  }, [isAdmin, permissions]);

  return {
    role,
    permissions,
    hasPermission,
    hasAnyPermission,
    hasAllPermissions,
    loading,
    isAdmin,
    isSupervisor,
    reloadPermissions: fetchPermissions,
  };
}
