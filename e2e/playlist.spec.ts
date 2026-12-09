import { expect, test } from '@playwright/test';
import { failStreams, LISTA, listaOffline, serveLista } from './support';

test.beforeEach(async ({ page }) => failStreams(page));

test('Diagnóstico summarizes the Lista de Chile and says where it came from', async ({ page }) => {
  await serveLista(page);
  await page.goto('/');
  await page.keyboard.press('F4');

  const row = page.getByRole('row', { name: /Lista de Verteles Chile/ });
  await expect(row).toContainText('106 Canales · 188 Fuentes · descargada');

  await page.unroute(LISTA);
  await listaOffline(page);
  await page.reload();
  await page.keyboard.press('F4');

  await expect(row).toContainText('106 Canales · 188 Fuentes · copia guardada');
});
