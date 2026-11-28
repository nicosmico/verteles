import { expect, test } from '@playwright/test';
import { failStreams, serveLista } from './support';

test.beforeEach(async ({ page }) => {
  await serveLista(page);
  await failStreams(page);
});

test('Diagnóstico counts app launches across restarts', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('F4');
  await expect(page.getByRole('row', { name: /Aperturas/ })).toHaveText(/Aperturas\s*1$/);

  await page.reload();
  await page.keyboard.press('F4');
  await expect(page.getByRole('row', { name: /Aperturas/ })).toHaveText(/Aperturas\s*2$/);
});

test('without IndexedDB the app still plays and says it cannot persist', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, 'indexedDB', { value: undefined }));

  await page.goto('/');
  await expect(page.getByRole('region', { name: 'Canal actual' })).toContainText('24 horas');
  await page.keyboard.press('F4');

  await expect(page.getByRole('row', { name: /Aperturas/ })).toContainText('Sin persistencia');
});
