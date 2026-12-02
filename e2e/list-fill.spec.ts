import { expect, test, type Page } from '@playwright/test';
import { buildCatalog } from '../src/domain/playlist/countryCatalog';
import { chileChannels, expectListFills, failStreams, hideMostChileChannels, named, playStreams, serveLista, serveLogos } from './support';

// Every virtualized list on a TV (keys) and with a mouse must fill its view wherever it is scrolled.
// Mis Listas and the Grupos column are plain lists (not virtualized), so they have no fill to check.
// The phone's lists are in phone-list-fill.spec.ts.
const channelsOfChile = chileChannels();
const lastChannel = channelsOfChile.at(-1)!.name;
const catalogEntries = buildCatalog({ addedUrls: [], language: 'es-AR' });
const lastCountry = catalogEntries.at(-1)!.name;

const selector = (page: Page) => page.getByRole('navigation', { name: 'Selector de canales' });
const channels = (page: Page) => selector(page).getByRole('listbox', { name: 'Canales' });
const groups = (page: Page) => selector(page).getByRole('listbox', { name: 'Grupos' });
const mine = (page: Page) => page.getByRole('navigation', { name: 'Mis Listas' });
const form = (page: Page) => page.getByRole('navigation', { name: 'Agregar lista' });
const catalog = (page: Page) => page.getByRole('navigation', { name: 'Listas sugeridas por país' });
const settings = (page: Page) => page.getByRole('navigation', { name: 'Ajustes' });
const tuned = (page: Page) => page.getByRole('region', { name: 'Canal actual' }).getByRole('heading', { level: 1 });

test.use({ locale: 'es-AR' });

test.beforeEach(async ({ page }) => {
  await serveLista(page);
  await serveLogos(page);
  await page.route('https://iptv-org.github.io/**', (route) => route.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' } }));
});

async function start(page: Page) {
  await page.goto('/');
  await expect(tuned(page)).toHaveText('24 horas');
}

test.describe('on the TV (keys)', () => {
  test.beforeEach(async ({ page }) => {
    await playStreams(page);
  });

  test('Selector de canales: the Channels fill the list from the first to the last', async ({ page }) => {
    await start(page);
    await page.keyboard.press('Enter');
    await expect(selector(page)).toBeVisible();
    await expectListFills(page, channels(page), { mode: 'keys', count: channelsOfChile.length, lastItem: named(lastChannel) });
  });

  test('Canales ocultos: the long list fills the view from the first to the last', async ({ page }) => {
    await start(page);
    const hidden = await hideMostChileChannels(page);
    await expect(tuned(page)).toHaveText('24 horas');
    await expect(page.getByRole('region', { name: 'Canal actual' })).toContainText('En vivo', { timeout: 15_000 });
    await page.keyboard.press('Enter');
    await page.keyboard.press('ArrowLeft');
    for (let i = 0; i < 12; i++) await page.keyboard.press('ArrowDown'); // Down to Ajustes, the last entry.
    await page.keyboard.press('Enter');
    await expect(settings(page)).toBeVisible();
    await page.keyboard.press('Enter'); // Canales ocultos
    const list = settings(page).getByRole('listbox', { name: 'Canales ocultos' });
    await expect(list.getByRole('option').first()).toBeVisible();
    await expectListFills(page, list, { mode: 'keys', count: hidden.length, lastItem: named(hidden.at(-1)!.name) });
  });

  test('Listas sugeridas por país: the catalog fills the view from the first country to the last', async ({ page }) => {
    await start(page);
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
    await expectListFills(page, catalog(page).getByRole('listbox', { name: 'Países' }), {
      mode: 'keys',
      count: catalogEntries.length,
      lastItem: named(lastCountry),
    });
  });
});

test.describe('on a desktop with a mouse', () => {
  test.beforeEach(async ({ page }) => {
    await failStreams(page);
  });

  /** Two moves: the first only arrives, the second is a movement. Over the video, beside the Selector. */
  async function openSelector(page: Page) {
    await page.mouse.move(1500, 300);
    await page.mouse.move(1520, 320);
    await page.getByRole('button', { name: 'Canales' }).click();
    await expect(selector(page)).toBeVisible();
  }

  test('Selector de canales: the browser scrolls the Channels and they fill the list', async ({ page }) => {
    await start(page);
    await openSelector(page);
    await expectListFills(page, channels(page), { mode: 'native', lastItem: named(lastChannel) });
  });

  test('Canales ocultos: the wheel scrolls the long list and it fills the view', async ({ page }) => {
    await start(page);
    const hidden = await hideMostChileChannels(page);
    await expect(tuned(page)).toHaveText('24 horas');
    await openSelector(page);
    await groups(page).getByRole('option', { name: 'Ajustes', exact: true }).click();
    await settings(page).getByRole('option', { name: /Canales ocultos/ }).click();
    const list = settings(page).getByRole('listbox', { name: 'Canales ocultos' });
    await expect(list.getByRole('option').first()).toBeVisible();
    await expectListFills(page, list, { mode: 'wheel', count: hidden.length, lastItem: named(hidden.at(-1)!.name) });
  });

  test('Listas sugeridas por país: the wheel scrolls the catalog and it fills the view', async ({ page }) => {
    await start(page);
    await openSelector(page);
    await groups(page).getByRole('option', { name: 'Listas', exact: true }).click();
    await mine(page).getByRole('option', { name: /Agregar lista/ }).click();
    await form(page).getByRole('button', { name: /Listas sugeridas por país/ }).click();
    await expect(catalog(page)).toBeVisible();
    await expectListFills(page, catalog(page).getByRole('listbox', { name: 'Países' }), {
      mode: 'wheel',
      count: catalogEntries.length,
      lastItem: named(lastCountry),
    });
  });
});
