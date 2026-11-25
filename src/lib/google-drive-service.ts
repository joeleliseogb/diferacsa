'use client';

export interface GoogleDriveConfig {
  enabled: boolean;
  folderId: string;
  folderName: string;
  folderUrl: string;
  accountEmail: string;
}

const GDRIVE_CONFIG_KEY = 'diferacsa:gdrive_config';

export const defaultGDriveConfig: GoogleDriveConfig = {
  enabled: true,
  folderId: '1DIFERACSA_CATALOG_IMAGES_ROOT',
  folderName: 'Imágenes Catálogo Diferacsa (Google Drive)',
  folderUrl: 'https://drive.google.com/drive/folders/1DIFERACSA_CATALOG_IMAGES_ROOT',
  accountEmail: 'almacen.diferacsa@gmail.com',
};

/**
 * Obtiene la configuración actual de Google Drive
 */
export function getGoogleDriveConfig(): GoogleDriveConfig {
  if (typeof window === 'undefined') return defaultGDriveConfig;
  try {
    const stored = localStorage.getItem(GDRIVE_CONFIG_KEY);
    if (stored) {
      return { ...defaultGDriveConfig, ...JSON.parse(stored) };
    }
  } catch {
    // fallback
  }
  return defaultGDriveConfig;
}

/**
 * Guarda la configuración de Google Drive
 */
export function saveGoogleDriveConfig(config: Partial<GoogleDriveConfig>): GoogleDriveConfig {
  const current = getGoogleDriveConfig();
  const updated = { ...current, ...config };
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(GDRIVE_CONFIG_KEY, JSON.stringify(updated));
    } catch {
      // ignore
    }
  }
  return updated;
}

/**
 * Extrae el ID de archivo de Google Drive desde diversos formatos de URL compartida:
 * - https://drive.google.com/file/d/{FILE_ID}/view?usp=sharing
 * - https://drive.google.com/open?id={FILE_ID}
 * - https://drive.google.com/uc?id={FILE_ID}
 * - https://docs.google.com/file/d/{FILE_ID}/edit
 * - O directamente un FILE_ID alfanumérico
 */
export function extractGoogleDriveFileId(input: string): string | null {
  if (!input) return null;
  const trimmed = input.trim();

  // Pattern 1: /file/d/{ID}
  const fileDMatch = trimmed.match(/\/file\/d\/([a-zA-Z0-9_-]{25,})/i);
  if (fileDMatch && fileDMatch[1]) {
    return fileDMatch[1];
  }

  // Pattern 2: id={ID}
  const idParamMatch = trimmed.match(/[?&]id=([a-zA-Z0-9_-]{25,})/i);
  if (idParamMatch && idParamMatch[1]) {
    return idParamMatch[1];
  }

  // Pattern 3: lh3.googleusercontent.com/d/{ID}
  const lh3Match = trimmed.match(/googleusercontent\.com\/d\/([a-zA-Z0-9_-]{25,})/i);
  if (lh3Match && lh3Match[1]) {
    return lh3Match[1];
  }

  // Pattern 4: Bare Google Drive ID (usually 28-33 chars base64url)
  if (/^[a-zA-Z0-9_-]{28,45}$/.test(trimmed)) {
    return trimmed;
  }

  return null;
}

/**
 * Convierte cualquier URL de Google Drive en una URL directa CDN de alta velocidad:
 * Utiliza https://lh3.googleusercontent.com/d/{FILE_ID}=w1000 que sirve la imagen
 * directamente desde la infraestructura global de Google sin redirección ni límite de ancho de banda del servidor.
 */
export function formatGoogleDriveDirectUrl(input: string): { isDrive: boolean; directUrl: string; fileId: string | null } {
  const fileId = extractGoogleDriveFileId(input);
  if (fileId) {
    return {
      isDrive: true,
      fileId,
      // URL directa CDN oficial de Google para servir imágenes de Drive en aplicaciones web
      directUrl: `https://lh3.googleusercontent.com/d/${fileId}=w1000`,
    };
  }

  return {
    isDrive: false,
    fileId: null,
    directUrl: input.trim(),
  };
}

/**
 * Normaliza cualquier URL de imagen del producto, detectando si es de Drive para optimizarla
 */
export function normalizeProductImageUrl(url: string): string {
  if (!url) return '';
  const parsed = formatGoogleDriveDirectUrl(url);
  return parsed.directUrl;
}
