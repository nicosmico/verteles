import { expect, test, type Page } from '@playwright/test';
import {
  CHILE,
  chileChannels,
  chileM3u,
  expectListFills,
  fixture,
  LEGACY_CHILE,
  LEGACY_LISTA,
  listaLoaded,
  listaOffline,
  LISTA,
  named,
  playStreams,
  seedValue,
  serveLista,
  serveLogos,
  storedValue,
  watchListaLoads,
} from './support';

// Verteles Chile (docs/tickets/fase-5/06-app-usa-chile-m3u.md): the app downloads `chile.m3u`, and a device that
// installed v0.4.x (the Lista de Chile of Alplox) keeps its Favorito, its Canal oculto and its last Channel.
const selector = (page: Page) => page.getByRole('navigation', { name: 'Selector de canales' });
const channels = (page: Page) => selector(page).getByRole('listbox', { name: 'Canales' });
const focusedGroup = (page: Page) => selector(page).getByRole('listbox', { name: 'Grupos' }).locator('[aria-selected="true"]');
const settings = (page: Page) => page.getByRole('navigation', { name: 'Ajustes' });
const tuned = (page: Page) => page.getByRole('region', { name: 'Canal actual' }).getByRole('heading', { level: 1 });

const old = chileChannels();
const first = old.find((channel) => channel.key === '24 horas [cl]')!;
const adn = old.find((channel) => channel.key === 'radio adn [cl]')!;
const copyOf = ({ name, logo, group, sources }: typeof adn) => ({ name, logo, group, sources });

/** Every request to the old Alplox URL: the new app must never make one. */
async function watchLegacy(page: Page) {
  const hits: string[] = [];
  await page.route(LEGACY_LISTA, (route) => {
    hits.push(route.request().url());
    return route.fulfill({ body: fixture, headers: { 'access-control-allow-origin': '*' } });
  });
  return hits;
}

/**
 * What v0.4.x left on the device: the Lista de Chile under the Alplox URL (its id and url, named "Chile") with its
 * saved copy, a Favorito (Radio ADN), a Canal oculto (TVN) and the last Channel (24 horas). Written once the app
 * has opened the database, then the app reads it on the next load.
 */
async function seedV04(page: Page) {
  await listaOffline(page);
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Reintentar' })).toBeVisible();
  await page.unroute(LISTA);
  const state: [string, unknown][] = [
    ['playlists', [{ id: LEGACY_CHILE, name: 'Chile', url: LEGACY_CHILE, country: 'CL', channels: old.length }]],
    ['activePlaylist', LEGACY_CHILE],
    [`playlist:${LEGACY_CHILE}`, { text: fixture, savedAt: 1 }],
    [`hidden:${LEGACY_CHILE}`, ['tvn [cl]']],
    ['favorites', [{ listId: LEGACY_CHILE, key: adn.key, copy: copyOf(adn) }]],
    ['lastChannel', first],
  ];
  for (const [key, value] of state) await seedValue(page, key, value);
}

async function reloadAndWaitForLista(page: Page) {
  await watchListaLoads(page);
  await page.reload();
  await listaLoaded(page);
}

/** In the Selector: the Favoritos Grupo, just above Todos. */
async function openFavoritos(page: Page) {
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowUp');
  await expect(focusedGroup(page)).toHaveText('Favoritos');
}

test.beforeEach(async ({ page }) => {
  await serveLogos(page);
  await playStreams(page);
});

test('a new install downloads chile.m3u and shows it as Verteles Chile, numbered by its tvg-chno', async ({ page }) => {
  await serveLista(page, 0, chileM3u);
  const legacy = await watchLegacy(page);
  await page.goto('/');

  await expect(tuned(page)).toHaveText('Canal 13');
  await expect(page.getByTestId('banner-number')).toHaveText('001');
  await expect.poll(() => storedValue(page, 'playlists')).toMatchObject([{ id: CHILE, name: 'Verteles Chile', url: CHILE, country: 'CL', channels: 5 }]);
  expect(await storedValue(page, 'activePlaylist')).toBe(CHILE);
  expect(await storedValue(page, `playlist:${CHILE}`)).toMatchObject({ text: chileM3u });
  await page.keyboard.press('Enter');
  await expect(selector(page).getByTestId('list-title')).toHaveText('Verteles Chile');
  expect(legacy).toEqual([]);
});

test('a new install with chile.m3u down shows the error with Reintentar, and there is no other Lista to fall back on', async ({ page }) => {
  await listaOffline(page);
  const legacy = await watchLegacy(page);
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Reintentar' })).toBeVisible();

  await page.unroute(LISTA);
  await serveLista(page, 0, chileM3u);
  await page.getByRole('button', { name: 'Reintentar' }).click();
  await expect(tuned(page)).toHaveText('Canal 13');
  expect(legacy).toEqual([]);
});

test('v0.4.x state after updating: the Favorito, the Canal oculto and the last Channel are still there, in Verteles Chile', async ({ page }) => {
  await seedV04(page);
  await serveLista(page, 0, chileM3u);
  const legacy = await watchLegacy(page);
  await reloadAndWaitForLista(page);

  // The last Channel is tuned (from its saved Sources) and the Lista is Verteles Chile, with the old id.
  await expect(tuned(page)).toHaveText(named(first.name));
  await expect(page.getByRole('region', { name: 'Canal actual' })).toContainText('En vivo', { timeout: 15_000 });
  await expect.poll(() => storedValue(page, 'playlists')).toMatchObject([{ id: LEGACY_CHILE, name: 'Verteles Chile', url: CHILE, country: 'CL', channels: 5 }]);
  expect(await storedValue(page, 'activePlaylist')).toBe(LEGACY_CHILE);

  await page.keyboard.press('Enter');
  await expect(selector(page).getByTestId('list-title')).toHaveText('Verteles Chile');
  // The new file is the one in use: its Channels (with its numbers) are there, and the oculto one is not.
  await expect(channels(page)).toContainText('Canal Nuevo');
  await expect(channels(page)).toContainText('Canal 13');
  await expect(channels(page)).not.toContainText('TVN');
  expect(await storedValue(page, `hidden:${LEGACY_CHILE}`)).toEqual(['tvn [cl]']);

  // The Favorito (Radio ADN) names its Lista.
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowUp');
  await expect(focusedGroup(page)).toHaveText('Favoritos');
  const row = channels(page).getByRole('option').first();
  await expect(row).toContainText('Radio ADN');
  await expect(row.getByTestId('row-list')).toHaveText('Verteles Chile');
  expect(await storedValue(page, 'favorites')).toMatchObject([{ listId: LEGACY_CHILE, key: 'radio adn [cl]' }]);

  // Its saved copy moved with it: the new file is saved under the new url and the old copy is gone.
  await expect.poll(() => storedValue(page, `playlist:${CHILE}`)).toMatchObject({ text: chileM3u });
  await expect.poll(() => storedValue(page, `playlist:${LEGACY_CHILE}`)).toBeUndefined();
  expect(legacy).toEqual([]);
});

test('the Canal oculto of v0.4.x can be shown again from Ajustes after updating', async ({ page }) => {
  await seedV04(page);
  await serveLista(page, 0, chileM3u);
  await reloadAndWaitForLista(page);
  await expect(tuned(page)).toHaveText(named(first.name));

  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowLeft');
  for (let i = 0; i < 60; i++) await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(settings(page)).toBeVisible();
  await page.keyboard.press('Enter'); // Canales ocultos
  const rows = settings(page).getByRole('listbox', { name: 'Canales ocultos' }).getByRole('option');
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText('TVN');
});

test('with chile.m3u down, the copy saved by v0.4.x keeps working: every Channel, the Favorito and the Canal oculto', async ({ page }) => {
  await seedV04(page);
  await listaOffline(page);
  const legacy = await watchLegacy(page);
  await reloadAndWaitForLista(page);

  await expect(tuned(page)).toHaveText(named(first.name));
  await page.keyboard.press('Enter');
  await expect(selector(page).getByTestId('list-title')).toHaveText('Verteles Chile');
  await expect(channels(page)).not.toContainText('TVN');
  // 106 Channels of the old copy, less the oculto one, from the first to the last.
  await expectListFills(page, channels(page), { mode: 'keys', count: old.length - 1, lastItem: named(old.at(-1)!.name) });
  await page.keyboard.press('Escape');

  // The old copy stays until the new file can be saved; a second launch is the same.
  expect(await storedValue(page, `playlist:${LEGACY_CHILE}`)).toMatchObject({ text: fixture });
  expect(await storedValue(page, `playlist:${CHILE}`)).toBeUndefined();
  await reloadAndWaitForLista(page);
  await expect(tuned(page)).toHaveText(named(first.name));
  await openFavoritos(page);
  await expect(channels(page).getByRole('option').first()).toContainText('Radio ADN');
  expect(legacy).toEqual([]);
});

test('with the network back, Actualizar listas ahora downloads the new file and replaces the old copy', async ({ page }) => {
  await seedV04(page);
  await listaOffline(page);
  await reloadAndWaitForLista(page);
  await expect(tuned(page)).toHaveText(named(first.name));
  await page.keyboard.press('Enter');
  await expect(channels(page)).not.toContainText('Canal Nuevo');

  await page.unroute(LISTA);
  await serveLista(page, 0, chileM3u);
  await page.keyboard.press('ArrowLeft');
  for (let i = 0; i < 60; i++) await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(settings(page)).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter'); // Actualizar listas ahora
  const results = settings(page).getByRole('status');
  await expect(results).toContainText('Verteles Chile');
  await expect(results).toContainText('Lista actualizada · 5 canales');

  await expect.poll(() => storedValue(page, `playlist:${CHILE}`)).toMatchObject({ text: chileM3u });
  await expect.poll(() => storedValue(page, `playlist:${LEGACY_CHILE}`)).toBeUndefined();
  await page.keyboard.press('ArrowLeft');
  await expect(selector(page)).toBeVisible();
  await expect(channels(page)).toContainText('Canal Nuevo');
});

test('on the web, the Sources marked verteles-cors are tried before the others', async ({ page }) => {
  const asked: string[] = [];
  await page.route(/streams\.test\/chile\/24h/, (route) => {
    asked.push(new URL(route.request().url()).pathname);
    return route.fallback();
  });
  await serveLista(page, 0, chileM3u);
  await page.goto('/');
  await expect(tuned(page)).toHaveText('Canal 13');
  await expect(page.getByRole('region', { name: 'Canal actual' })).toContainText('En vivo', { timeout: 15_000 });

  await page.keyboard.press('9');
  await page.keyboard.press('Enter');
  await expect(tuned(page)).toHaveText('24 Horas');
  await expect(page.getByRole('region', { name: 'Canal actual' })).toContainText('En vivo', { timeout: 15_000 });
  // The file lists 24h-a first, but only 24h-b can be read by a browser: it is the one asked for, and it plays.
  expect(asked[0]).toBe('/chile/24h-b.m3u8');
  expect(asked).not.toContain('/chile/24h-a.m3u8');
});
