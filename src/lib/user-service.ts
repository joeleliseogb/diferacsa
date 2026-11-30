'use client';

import type { UserRole } from './auth/permissions';

export type { UserRole } from './auth/permissions';

export interface User {
  id: string;
  username?: string;
  name: string;
  email: string;
  role: UserRole;
  branchId?: string;
  branchName?: string;
  branchScope?: 'own_branch' | 'all_branches';
  isActive?: boolean;
  tokenVersion?: number;
  // Solo enviados al crear/resetear desde formulario (jamás devueltos por GET /api/users)
  password?: string;
  pin?: string;
  // Compensación, Comisiones y Prestaciones (solo visibles en módulo RRHH con permiso)
  baseSalary?: number;
  bonusIncentive?: number;
  commissionRate?: number;
  commissionType?: 'sales_total' | 'gross_margin';
  hiringDate?: string;
}

export async function authenticateUser(
  emailOrName: string,
  passwordInput: string,
): Promise<User | null> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      mode: 'password',
      identifier: emailOrName,
      password: passwordInput,
    }),
  });

  if (!res.ok) return null;
  const data = await res.json();
  return (data.user as User) || null;
}

export async function authenticateWithPin(userId: string, pinInput: string): Promise<User | null> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      mode: 'pin',
      userId,
      pin: pinInput,
    }),
  });

  if (!res.ok) return null;
  const data = await res.json();
  return (data.user as User) || null;
}

export async function getUsers(branchId?: string): Promise<User[]> {
  const query = branchId && branchId !== 'all' ? `?branchId=${encodeURIComponent(branchId)}` : '';
  const url =
    typeof window !== 'undefined'
      ? `/api/users${query}`
      : `http://localhost:9002/api/users${query}`;

  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) {
    throw new Error('No se pudo cargar la lista de usuarios desde la base de datos.');
  }
  const data = await res.json();
  return Array.isArray(data.items) ? (data.items as User[]) : [];
}

export async function getUser(id: string): Promise<User | undefined> {
  const url =
    typeof window !== 'undefined'
      ? `/api/users/${encodeURIComponent(id)}`
      : `http://localhost:9002/api/users/${encodeURIComponent(id)}`;
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) return undefined;
  return (await res.json()) as User;
}

export async function saveUser(userToSave: User): Promise<User> {
  const url = `/api/users/${encodeURIComponent(userToSave.id)}`;
  const res = await fetch(url, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(userToSave),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'No se pudo guardar el usuario.');
  }
  return data as User;
}

export async function deleteUser(userId: string): Promise<void> {
  const res = await fetch(`/api/users/${encodeURIComponent(userId)}`, {
    method: 'DELETE',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'No se pudo eliminar el usuario.');
  }
}

export async function revokeUserSessions(userId: string): Promise<void> {
  const res = await fetch(`/api/auth/revoke-sessions/${encodeURIComponent(userId)}`, {
    method: 'POST',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'No se pudieron revocar las sesiones del usuario.');
  }
}
