'use client';

export interface UserWorkLocation {
  userId: string;
  path: string;
  title: string;
  timestamp: number;
}

const STORAGE_PREFIX = 'simplygest:last_work_location_';

// Módulos que no deben considerarse un puesto de trabajo para reanudar
const IGNORED_PATHS = ['/login', '/api', '/_next'];

/**
 * Guarda el último módulo o pantalla donde el usuario estuvo trabajando.
 */
export function saveUserWorkLocation(userId: string, path: string, title?: string): void {
  if (typeof window === 'undefined' || !userId || !path) return;

  // Ignorar rutas no operativas
  if (IGNORED_PATHS.some((ignored) => path.startsWith(ignored))) {
    return;
  }

  const workData: UserWorkLocation = {
    userId,
    path,
    title: title || inferTitleFromPath(path),
    timestamp: Date.now(),
  };

  try {
    localStorage.setItem(`${STORAGE_PREFIX}${userId}`, JSON.stringify(workData));
  } catch {
    // Manejar localStorage bloqueado o lleno en navegadores estrictos
  }
}

/**
 * Recupera el último lugar de trabajo guardado para un usuario.
 */
export function getUserLastWorkLocation(userId: string): UserWorkLocation | null {
  if (typeof window === 'undefined' || !userId) return null;

  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${userId}`);
    if (!raw) return null;

    const data: UserWorkLocation = JSON.parse(raw);
    if (data?.path && typeof data.path === 'string' && data.path.startsWith('/')) {
      // Validar que no sea login ni api
      if (!IGNORED_PATHS.some((ignored) => data.path.startsWith(ignored))) {
        return data;
      }
    }
  } catch {
    // Si hay error en el parseo, ignorar y retornar null
  }
  return null;
}

/**
 * Limpia el último lugar de trabajo de un usuario (ej. cierre voluntario de ciclo).
 */
export function clearUserWorkLocation(userId: string): void {
  if (typeof window === 'undefined' || !userId) return;
  try {
    localStorage.removeItem(`${STORAGE_PREFIX}${userId}`);
  } catch {}
}

/**
 * Obtiene un título amigable según la ruta
 */
export function inferTitleFromPath(pathname: string): string {
  if (pathname === '/dashboard') return 'Dashboard';
  if (pathname === '/workflow') return 'Flujo Operativo';
  if (pathname.startsWith('/tpv')) return 'Punto de Venta';
  if (pathname.startsWith('/customers')) return 'Clientes';
  if (pathname.startsWith('/orders')) return 'Pedidos';
  if (pathname.startsWith('/quotes')) return 'Presupuestos';
  if (pathname.startsWith('/deliveries')) return 'Entregas';
  if (pathname.startsWith('/reservations')) return 'Apartados';
  if (pathname.startsWith('/cash-register')) return 'Caja Central';
  if (pathname.startsWith('/invoicing')) return 'Facturación';
  if (pathname.startsWith('/purchases')) return 'Compras';
  if (pathname.startsWith('/inventory')) return 'Inventario';
  if (pathname.startsWith('/suppliers')) return 'Proveedores';
  if (pathname.startsWith('/repairs')) return 'Taller';
  if (pathname.startsWith('/settings/audit')) return 'Bitácora de Auditoría';
  if (pathname.startsWith('/settings/users')) return 'Usuarios y Permisos';
  if (pathname.startsWith('/settings/maintenance')) return 'Mantenimiento';
  if (pathname.startsWith('/settings')) return 'Configuración';
  return 'Diferacsa';
}
