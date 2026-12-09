import { expect, test, type Page } from '@playwright/test';
import { failStreams, LISTA as LIST, listaOffline as listOffline, serveLista as serveList } from './support';

const channel = (page: Page) => page.getByRole('region', { name: 'Canal actual' }).getByRole('heading', { level: 1 });

test.beforeEach(async ({ page }) => failStreams(page));

test('the first launch shows the loading screen until the Lista de Chile arrives', async ({ page }) => {
  await serveList(page, 800);
  await page.goto('/');

  await expect(page.getByText('Cargando la Lista de Chile…')).toBeVisible();
  await expect(page.getByRole('img', { name: 'Verteles' })).toBeVisible();
  await expect(channel(page)).toHaveText('24 horas');
  await expect(page.getByTestId('banner-number')).toHaveText('001');
});

test('a later launch tunes from the saved Lista even without network', async ({ page }) => {
  await serveList(page);
  await page.goto('/');
  await expect(channel(page)).toHaveText('24 horas');
  await expect(page.getByTestId('banner-number')).toHaveText('001');

  await page.unroute(LIST);
  await listOffline(page);
  await page.reload();

  await expect(channel(page)).toHaveText('24 horas');
  await expect(page.getByTestId('banner-number')).toHaveText('001');
});

test('without network and without a saved Lista, Reintentar recovers once the network is back', async ({ page }) => {
  await listOffline(page);
  await page.goto('/');

  await expect(page.getByRole('heading', { name: 'No pudimos cargar los canales' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Verteles' })).toBeVisible();

  await page.unroute(LIST);
  await serveList(page);
  await page.getByRole('button', { name: 'Reintentar' }).click();

  await expect(channel(page)).toHaveText('24 horas');
  await expect(page.getByTestId('banner-number')).toHaveText('001');
});
