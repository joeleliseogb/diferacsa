import { expect, test } from '@playwright/test';

test.describe('Diferacsa ERP — Smoke E2E', () => {
  test('carga la aplicación sin errores fatales de consola ni pantalla rota', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });

    const response = await page.goto('/', { waitUntil: 'domcontentloaded' });
    expect(response?.ok()).toBeTruthy();

    await expect(page.locator('body')).toBeVisible();
    expect(pageErrors).toEqual([]);
  });
});
