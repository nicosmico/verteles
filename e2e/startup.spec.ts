import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

const fixture = readFileSync('src/domain/playlist/fixtures/alplox-2026-11-26.m3u', 'utf8');
const LIST = /raw\.githubusercontent\.com/;

const serveList = (page: Page, delayMs = 0) =>
  page.route(LIST, async (route) => {
    if (delayMs) await new Promise((resolve) => setTimeout(resolve, delayMs));
    await route.fulfill({ body: fixture, headers: { 'access-control-allow-origin': '*' } });
  });
const listOffline = (page: Page) => page.route(LIST, (route) => route.abort('internetdisconnected'));

test.beforeEach(async ({ page }) => {
  await page.route(/\.m3u8|\/live\/|\/hls\//, (route) => route.fulfill({ status: 404 }));
});

test('the first launch shows the loading screen until the Lista de Chile arrives', async ({ page }) => {
  await serveList(page, 800);
  await page.goto('/');

  await expect(page.getByText('Cargando la Lista de Chile…')).toBeVisible();
  await page.keyboard.press('F2');
  await expect(page.getByTestId('now-playing')).toContainText('1 · 24 horas');
});

test('a later launch tunes from the saved Lista even without network', async ({ page }) => {
  await serveList(page);
  await page.goto('/');
  await page.keyboard.press('F2');
  await expect(page.getByTestId('now-playing')).toContainText('1 · 24 horas');

  await page.unroute(LIST);
  await listOffline(page);
  await page.reload();
  await page.keyboard.press('F2');

  await expect(page.getByTestId('now-playing')).toContainText('1 · 24 horas');
});

test('without network and without a saved Lista, Reintentar recovers once the network is back', async ({ page }) => {
  await listOffline(page);
  await page.goto('/');

  await expect(page.getByRole('heading', { name: 'No pudimos cargar los canales' })).toBeVisible();

  await page.unroute(LIST);
  await serveList(page);
  await page.getByRole('button', { name: 'Reintentar' }).click();

  await page.keyboard.press('F2');
  await expect(page.getByTestId('now-playing')).toContainText('1 · 24 horas');
});
