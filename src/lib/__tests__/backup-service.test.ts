import { describe, expect, it } from 'vitest';
import { restoreSqliteBackup } from '@/lib/backup-service';

describe('Respaldo y Restauración SQLite (Validación de Seguridad)', () => {
  it('rechaza archivos vacíos o demasiado pequeños antes de tocar la BD viva', async () => {
    await expect(restoreSqliteBackup(Buffer.from('vacio'), 'bad.db')).rejects.toThrow(
      /demasiado pequeño/,
    );
  });

  it('rechaza archivos que no tienen el encabezado binario SQLite 3', async () => {
    const fakePayload = Buffer.from('A'.repeat(2048), 'utf8');
    await expect(restoreSqliteBackup(fakePayload, 'fake.db')).rejects.toThrow(
      /no es una base de datos SQLite 3 válida/,
    );
  });

  it('rechaza archivos .gz corruptos antes de descomprimir', async () => {
    const badGzip = Buffer.from([0x1f, 0x8b, 0x08, ...Array(200).fill(0xff)]);
    await expect(restoreSqliteBackup(badGzip, 'corrupt.db.gz')).rejects.toThrow(
      /No se pudo descomprimir/,
    );
  });
});
