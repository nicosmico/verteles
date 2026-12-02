import { expect, test, type Page } from '@playwright/test';
import { failStreams, playStreams, serveLista } from './support';

async function openDiagnostics(page: Page) {
  await page.goto('/');
  await expect(page.getByRole('region', { name: 'Canal actual' })).toBeVisible();
  await page.keyboard.press('F4');
  await expect(page.getByRole('heading', { name: 'Diagnóstico' })).toBeVisible();
}

test.beforeEach(async ({ page }) => serveLista(page));

test('Diagnóstico shows the Chromium version the app is running on', async ({ page, browser }) => {
  await failStreams(page);
  await openDiagnostics(page);

  await expect(page.getByRole('row', { name: /Chromium/ })).toContainText(browser.version());
});

test('Diagnóstico shows how long the app took to become interactive', async ({ page }) => {
  await failStreams(page);
  await openDiagnostics(page);

  await expect(page.getByRole('row', { name: /Arranque/ })).toContainText(/\d+ ms/);
});

test('Diagnóstico shows how long the Lista took to parse and the worst frame while it loaded', async ({ page }) => {
  await failStreams(page);
  await openDiagnostics(page);

  await expect(page.getByRole('row', { name: /Carga de la Lista/ })).toContainText(/parseo \d+ ms · peor cuadro (\d+ ms|…)/);
});

test('Diagnóstico shows the app version, "dev" outside a release', async ({ page }) => {
  await failStreams(page);
  await openDiagnostics(page);

  await expect(page.getByRole('row', { name: /Versión/ })).toContainText('dev');
});

test('Diagnóstico shows the last remote key and what the platform reported', async ({ page }) => {
  await failStreams(page);
  await openDiagnostics(page);

  await page.keyboard.press('PageUp');
  await expect(page.getByRole('row', { name: /Última tecla/ })).toContainText('ChannelUp (PageUp)');

  await page.keyboard.press('q');
  await expect(page.getByRole('row', { name: /Última tecla/ })).toContainText('Desconocida (q)');
});

test('Diagnóstico times the first frame after opening and after each Zapping', async ({ page }) => {
  await playStreams(page);
  await openDiagnostics(page);

  await expect(page.getByRole('row', { name: /Apertura → video/ })).toContainText(/\d+ ms · sintoniza a los \d+ ms \+ \d+ ms de video/);
  await page.keyboard.press('PageUp');
  await expect(page.getByRole('row', { name: /Zapping/ })).toContainText(/último \d+ ms · mediana de 1: \d+ ms/);
});
