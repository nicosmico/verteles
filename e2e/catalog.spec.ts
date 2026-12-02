import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { failStreams, playStreams, serveLista, serveLogos, storedValue } from './support';

// Listas sugeridas por país (docs/tickets/fase-3/09-catalogo-iptv-org-opcional.md), with iptv-org served locally.
const AR = readFileSync('e2e/fixtures/iptv-org/ar.m3u', 'utf8');
const AR_URL = 'https://iptv-org.github.io/iptv/countries/ar.m3u';
const headers = { 'access-control-allow-origin': '*' };

/** Argentina has a Lista, Afganistán has none (404), Albania's is not a Lista at all. */
async function serveIptvOrg(page: Page) {
  await page.route('https://iptv-org.github.io/**', (route) => {
    const file = new URL(route.request().url()).pathname.split('/').pop();
    if (file === 'ar.m3u') return route.fulfill({ body: AR, headers });
    if (file === 'al.m3u') return route.fulfill({ body: '#EXTM3U\n', headers });
    return route.fulfill({ status: 404, headers });
  });
}

test.use({ locale: 'es-AR' });

const tuned = (page: Page) => page.getByRole('region', { name: 'Canal actual' }).getByRole('heading', { level: 1 });
const mine = (page: Page) => page.getByRole('navigation', { name: 'Mis Listas' });
const form = (page: Page) => page.getByRole('navigation', { name: 'Agregar lista' });
const catalog = (page: Page) => page.getByRole('navigation', { name: 'Listas sugeridas por país' });

test.beforeEach(async ({ page }) => {
  await serveLista(page);
  await serveLogos(page);
  await serveIptvOrg(page);
});

test.describe('on the TV', () => {
  test.beforeEach(async ({ page }) => {
    await playStreams(page);
    await page.goto('/');
    await expect(tuned(page)).toHaveText('24 horas');
  });

  async function openCatalog(page: Page) {
    await page.keyboard.press('Enter');
    await page.keyboard.press('ArrowLeft');
    for (let i = 0; i < 12; i++) await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('Enter');
    await expect(mine(page)).toBeVisible();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(form(page)).toBeVisible();
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('Enter');
    await expect(catalog(page)).toBeVisible();
  }

  test('adds a country from the catalog: its Lista is active, with tidy names and Grupos in Spanish', async ({ page }) => {
    await openCatalog(page);
    const rows = catalog(page).getByRole('option');
    await expect(rows.first()).toContainText('Argentina');
    await expect(rows.first()).toContainText('Sugerida');

    await page.keyboard.press('Enter');

    // Channel 1 of the new Lista, without the quality suffix, and a name in Spanish.
    await expect(tuned(page)).toHaveText('Canal Uno');
    await expect(page.getByTestId('banner-number')).toHaveText('001');
    const library = (await storedValue(page, 'playlists')) as { name: string; url: string }[];
    expect(library.map((p) => [p.name, p.url])).toEqual([
      ['Chile', expect.stringContaining('raw.githubusercontent.com')],
      ['Argentina', AR_URL],
    ]);
    expect(await storedValue(page, 'activePlaylist')).toBe(AR_URL);

    // The Grupos are in Spanish, and the second quality is a Source, not another Channel.
    // The Selector reopens on the new Lista; ◀ shows its Grupos.
    await page.keyboard.press('ArrowLeft');
    const groups = page.getByRole('navigation', { name: 'Selector de canales' }).getByRole('listbox', { name: 'Grupos' });
    await expect(groups).toContainText('Noticias');
    await expect(groups).toContainText('Deportes');
    await expect(groups).toContainText('Otros');
  });

  test('a country already added says AGREGADA and OK does nothing on it', async ({ page }) => {
    await openCatalog(page);
    await page.keyboard.press('Enter');
    await expect(tuned(page)).toHaveText('Canal Uno');

    await openMyListsAdd(page);
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('Enter');
    const first = catalog(page).getByRole('option').first();
    await expect(first).toContainText('Agregada');
    await page.keyboard.press('Enter');
    await expect(catalog(page)).toBeVisible();
    await expect(tuned(page)).toHaveText('Canal Uno');
  });

  test('a country with no Lista, or an empty one, says so and adds nothing; ◀ goes one step back and Back closes everything', async ({ page }) => {
    await openCatalog(page);
    await page.keyboard.press('ArrowDown'); // Afganistán: 404
    await page.keyboard.press('Enter');
    await expect(catalog(page)).toContainText('Este país no tiene canales en el catálogo');
    await page.keyboard.press('ArrowDown'); // Albania: empty
    await page.keyboard.press('Enter');
    await expect(catalog(page)).toContainText('Este país no tiene canales en el catálogo');
    expect(await storedValue(page, 'playlists')).toHaveLength(1);

    await page.keyboard.press('ArrowLeft');
    await expect(form(page)).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(catalog(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(catalog(page)).toHaveCount(0);
    await expect(form(page)).toHaveCount(0);
    await expect(tuned(page)).toHaveText('24 horas');
  });

  test('the whole catalog is walked with ▼ and only a few rows are in the page', async ({ page }) => {
    await openCatalog(page);
    for (let i = 0; i < 60; i++) await page.keyboard.press('ArrowDown');
    const rows = catalog(page).getByRole('option');
    expect(await rows.count()).toBeLessThan(25);
    await expect(catalog(page).locator('[aria-selected="true"]')).toHaveCount(1);
  });

  async function openMyListsAdd(page: Page) {
    // The Selector is already open after adding.
    await page.keyboard.press('ArrowLeft');
    for (let i = 0; i < 14; i++) await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('Enter');
    await expect(mine(page)).toBeVisible();
    for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(form(page)).toBeVisible();
  }
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('adds a country with a tap: the sheet closes and the new Lista is active; a country with no Lista says so', async ({ page }) => {
    await failStreams(page);
    await page.goto('/');
    await expect(tuned(page)).toHaveText('24 horas');
    const sheet = page.getByRole('dialog');

    await page.getByRole('button', { name: /^Lista:/i }).tap();
    await sheet.getByRole('button', { name: 'Agregar lista' }).tap();
    await sheet.getByRole('button', { name: /Listas sugeridas por país/ }).tap();
    const rows = sheet.getByRole('listbox', { name: 'Países' }).getByRole('option');
    await expect(rows.first()).toContainText('Argentina');
    expect(await rows.count()).toBeLessThan(25);

    await rows.nth(1).tap(); // Afganistán: 404
    await expect(sheet.getByRole('alert')).toHaveText('Este país no tiene canales en el catálogo');
    await sheet.getByRole('button', { name: 'Volver' }).tap();
    await expect(sheet.getByRole('button', { name: 'Agregar', exact: true })).toBeVisible();
    await sheet.getByRole('button', { name: /Listas sugeridas por país/ }).tap();

    await rows.first().tap();
    await expect(sheet).toHaveCount(0);
    await expect(tuned(page)).toHaveText('Canal Uno');
    expect(await storedValue(page, 'activePlaylist')).toBe(AR_URL);
  });
});
