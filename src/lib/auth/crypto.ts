import crypto from 'node:crypto';

const SCRYPT_KEYLEN = 64;
const SCRYPT_COST = 16384; // N = 2^14
const SCRYPT_BLOCK_SIZE = 8;
const SCRYPT_PARALLELIZATION = 1;
const HASH_PREFIX = 'scrypt$v1$';

/**
 * Genera un hash criptográfico con salt único usando Node.js crypto.scrypt.
 * Nunca almacena secretos en texto plano.
 */
export function hashSecret(plainText: string): string {
  const normalized = plainText.trim();
  if (!normalized) {
    throw new Error('El secreto a hashear no puede estar vacío');
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(normalized, salt, SCRYPT_KEYLEN, {
    N: SCRYPT_COST,
    r: SCRYPT_BLOCK_SIZE,
    p: SCRYPT_PARALLELIZATION,
  });
  return `${HASH_PREFIX}${salt}$${derived.toString('hex')}`;
}

export function isHashedSecret(value: string | null | undefined): boolean {
  return typeof value === 'string' && value.startsWith(HASH_PREFIX);
}

/**
 * Verifica un secreto (contraseña o PIN) en tiempo constante contra un hash scrypt.
 */
export function verifySecret(plainText: string, storedValue: string | null | undefined): boolean {
  if (!plainText || !storedValue) return false;
  if (!isHashedSecret(storedValue)) {
    // Soporte transitorio solo si un registro legacy aún no pasó por el script one-shot
    const a = Buffer.from(plainText);
    const b = Buffer.from(storedValue);
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }

  const body = storedValue.slice(HASH_PREFIX.length);
  const parts = body.split('$');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;

  const expectedBuf = Buffer.from(expectedHex, 'hex');
  const derivedBuf = crypto.scryptSync(plainText.trim(), salt, expectedBuf.length, {
    N: SCRYPT_COST,
    r: SCRYPT_BLOCK_SIZE,
    p: SCRYPT_PARALLELIZATION,
  });

  if (derivedBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(derivedBuf, expectedBuf);
}

// Rate limiter en memoria por clave (ej. supervisorId o IP+username): 5 fallos / 15 min
interface RateLimitEntry {
  failures: number;
  windowStart: number;
  blockedUntil: number;
}

const rateLimitStore = new Map<string, RateLimitEntry>();
const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000;

export function checkRateLimit(
  key: string,
  now = Date.now(),
): { allowed: boolean; retryAfterSec: number } {
  const entry = rateLimitStore.get(key);
  if (!entry) return { allowed: true, retryAfterSec: 0 };

  if (entry.blockedUntil > now) {
    return {
      allowed: false,
      retryAfterSec: Math.ceil((entry.blockedUntil - now) / 1000),
    };
  }

  if (now - entry.windowStart > WINDOW_MS) {
    rateLimitStore.delete(key);
    return { allowed: true, retryAfterSec: 0 };
  }

  return { allowed: true, retryAfterSec: 0 };
}

export function recordFailedAttempt(
  key: string,
  now = Date.now(),
): { blocked: boolean; remaining: number } {
  const existing = rateLimitStore.get(key);
  if (!existing || now - existing.windowStart > WINDOW_MS) {
    rateLimitStore.set(key, { failures: 1, windowStart: now, blockedUntil: 0 });
    return { blocked: false, remaining: MAX_ATTEMPTS - 1 };
  }

  const failures = existing.failures + 1;
  const blocked = failures >= MAX_ATTEMPTS;
  rateLimitStore.set(key, {
    failures,
    windowStart: existing.windowStart,
    blockedUntil: blocked ? now + WINDOW_MS : 0,
  });

  return { blocked, remaining: Math.max(0, MAX_ATTEMPTS - failures) };
}

export function clearRateLimit(key: string): void {
  rateLimitStore.delete(key);
}
