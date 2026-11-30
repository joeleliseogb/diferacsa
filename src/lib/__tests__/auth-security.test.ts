import { describe, expect, it } from 'vitest';
import {
  checkRateLimit,
  clearRateLimit,
  hashSecret,
  isHashedSecret,
  recordFailedAttempt,
  verifySecret,
} from '@/lib/auth/crypto';
import {
  ALL_ROLES,
  allPermissions,
  defaultPermissionsByRole,
  permissionDefinitions,
} from '@/lib/auth/permissions';
import { signSessionToken, verifySessionToken } from '@/lib/auth/session';

describe('Seguridad C1 — Hashing scrypt, Sesiones HMAC, Rate-Limit y Matriz RBAC', () => {
  it('hashea contraseñas y PINs con salt único y verifica en tiempo constante', () => {
    const hash1 = hashSecret('MiClaveSegura2026!');
    const hash2 = hashSecret('MiClaveSegura2026!');

    expect(isHashedSecret(hash1)).toBe(true);
    expect(hash1).not.toBe(hash2);
    expect(verifySecret('MiClaveSegura2026!', hash1)).toBe(true);
    expect(verifySecret('ClaveIncorrecta', hash1)).toBe(false);
  });

  it('firma y valida tokens de sesión HMAC-SHA256 y rechaza manipulación o expiración', () => {
    const token = signSessionToken({
      userId: 'usr-38',
      role: 'Admin',
      branchId: 'branch-matriz',
      branchScope: 'all_branches',
      tokenVersion: 1,
    });

    const parsed = verifySessionToken(token);
    expect(parsed).not.toBeNull();
    expect(parsed?.userId).toBe('usr-38');
    expect(parsed?.role).toBe('Admin');
    expect(parsed?.tokenVersion).toBe(1);

    // Manipulación del payload invalida la firma
    const [, sig] = token.split('.');
    const forgedPayload = Buffer.from(
      JSON.stringify({
        userId: 'usr-999',
        role: 'Admin',
        exp: Math.floor(Date.now() / 1000) + 3600,
      }),
    ).toString('base64url');
    expect(verifySessionToken(`${forgedPayload}.${sig}`)).toBeNull();

    // Token expirado es rechazado
    const expired = signSessionToken(
      {
        userId: 'usr-38',
        role: 'Admin',
        branchId: 'branch-matriz',
        branchScope: 'all_branches',
        tokenVersion: 1,
      },
      -10,
    );
    expect(verifySessionToken(expired)).toBeNull();
  });

  it('bloquea tras 5 intentos fallidos de PIN y permite limpiar tras éxito', () => {
    const key = 'test-sup-pin-rate-limit';
    clearRateLimit(key);

    for (let i = 0; i < 4; i++) {
      const attempt = recordFailedAttempt(key);
      expect(attempt.blocked).toBe(false);
      expect(checkRateLimit(key).allowed).toBe(true);
    }

    const fifth = recordFailedAttempt(key);
    expect(fifth.blocked).toBe(true);
    expect(checkRateLimit(key).allowed).toBe(false);

    clearRateLimit(key);
    expect(checkRateLimit(key).allowed).toBe(true);
  });

  it('garantiza cobertura completa y principio de mínimo privilegio en la matriz RBAC', () => {
    // Todo permiso definido existe en permissionDefinitions
    for (const perm of allPermissions) {
      expect(permissionDefinitions[perm]).toBeDefined();
    }

    // Todos los 12 roles tienen entrada definida
    for (const role of ALL_ROLES) {
      expect(defaultPermissionsByRole[role]).toBeDefined();
    }

    // Admin tiene el 100% de privilegios
    expect(defaultPermissionsByRole.Admin.length).toBe(allPermissions.length);

    // Gerente General no puede restaurar BD (exclusivo de Admin)
    expect(defaultPermissionsByRole['Gerente General']).not.toContain('restaurar-backup-bd');

    // Vendedor NO ve costos, auditoría, backups ni puede anular facturas SAT
    expect(defaultPermissionsByRole.Vendedor).not.toContain('ver-costos-compra');
    expect(defaultPermissionsByRole.Vendedor).not.toContain('ver-margenes');
    expect(defaultPermissionsByRole.Vendedor).not.toContain('ver-auditoria');
    expect(defaultPermissionsByRole.Vendedor).not.toContain('anular-facturas');
    expect(defaultPermissionsByRole.Vendedor).not.toContain('exportar-backup-bd');
    expect(defaultPermissionsByRole.Vendedor).not.toContain('restaurar-backup-bd');
    expect(defaultPermissionsByRole.Vendedor).toContain('ver-mis-comisiones');

    // Cajero puede operar caja y certificar, pero NO ver costos ni restaurar BD
    expect(defaultPermissionsByRole.Cajero).toContain('acceder-caja');
    expect(defaultPermissionsByRole.Cajero).toContain('certificar-facturas');
    expect(defaultPermissionsByRole.Cajero).not.toContain('ver-costos-compra');
    expect(defaultPermissionsByRole.Cajero).not.toContain('restaurar-backup-bd');
  });
});
