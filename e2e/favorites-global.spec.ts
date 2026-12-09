import { expect, test, type Page } from '@playwright/test';
import { listaLoaded, listaOffline, playStreams, serveLista, serveLogos, storedLastChannel, storedValue, watchListaLoads } from './support';

// Favoritos globales (docs/tickets/fase-3/03-favoritos-globales.md): one for every Lista, each with its Lista.
const SPORTS_URL = 'https://lists.test/deportes.m3u';
const SPORTS = `#EXTM3U
#EXTINF:-1 tvg-id="dep1" group-title="sports",Deportes Uno
https://streams.test/d1.m3u8
#EXTINF:-1 tvg-id="dep2" group-title="sports",Deportes Dos
https://streams.test/d2.m3u8
`;

const selector = (page: Page) => page.getByRole('navigation', { name: 'Selector de canales' });
const channels = (page: Page) => selector(page).getByRole('listbox', { name: 'Canales' });
const focusedGroup = (page: Page) => selector(page).getByRole('listbox', { name: 'Grupos' }).locator('[aria-selected="true"]');
const mine = (page: Page) => page.getByRole('navigation', { name: 'Mis Listas' });
const form = (page: Page) => page.getByRole('navigation', { name: 'Agregar por URL' });
const tuned = (page: Page) => page.getByRole('region', { name: 'Canal actual' }).getByRole('heading', { level: 1 });
const number = (page: Page) => page.getByTestId('banner-number');

async function holdOk(page: Page) {
  await page.keyboard.down('Enter');
  await page.waitForTimeout(1000);
  await page.keyboard.up('Enter');
}

/** Opens the Selector and focuses the Favoritos Grupo (just above Todos). */
async function openFavoritos(page: Page) {
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowUp');
  await expect(focusedGroup(page)).toHaveText('Favoritos');
}

/** What phase 2 left on the device: only the keys, all of the Lista de Chile. */
async function seedPhase2Favorites(page: Page) {
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('verteles');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction('kv', 'readwrite');
          tx.objectStore('kv').put(['24 horas [cl]', 'radio adn [cl]'], 'favorites');
          tx.oncomplete = () => {
            open.result.close();
            resolve();
          };
        };
      }),
  );
}

/** Reloads and waits for the Lista: the heading shows from the saved last Channel, but OK does nothing before it. */
async function reloadAndWaitForLista(page: Page) {
  await watchListaLoads(page);
  await page.reload();
  await listaLoaded(page);
}

/** Adds the Deportes Lista from Mis Listas: it becomes the active one. */
async function addSports(page: Page) {
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowLeft');
  for (let i = 0; i < 12; i++) await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowUp'); // clamped on Ajustes, the last entry: Listas is one up
  await page.keyboard.press('Enter');
  await expect(mine(page)).toBeVisible();
  await page.keyboard.press('ArrowDown'); // Explorar listas
  await page.keyboard.press('ArrowDown'); // Agregar por URL
  await page.keyboard.press('Enter');
  await expect(form(page)).toBeVisible();
  await page.keyboard.type(SPORTS_URL);
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(tuned(page)).toHaveText('Deportes Uno');
  await page.keyboard.press('Escape');
}

test.beforeEach(async ({ page }) => {
  await serveLista(page);
  await serveLogos(page);
  await playStreams(page);
  await page.route('https://lists.test/**', (route) =>
    route.fulfill({ body: SPORTS, headers: { 'access-control-allow-origin': '*' } }),
  );
  await page.goto('/');
  await expect(tuned(page)).toHaveText('24 horas');
  await expect(page.getByRole('region', { name: 'Canal actual' })).toContainText('En vivo', { timeout: 15_000 });
});

test('a Favorito marked in Chile stays after switching Lista, names its Lista and plays without switching the active Lista', async ({ page }) => {
  await holdOk(page);
  await expect(page.getByTestId('favorite-pill')).toHaveText('★ Agregado a Favoritos');
  await addSports(page);

  await openFavoritos(page);
  const row = channels(page).getByRole('option').first();
  await expect(row).toContainText('24 horas');
  await expect(row.getByTestId('row-list')).toHaveText('Verteles Chile');
  await expect(selector(page)).toContainText('Favoritos · todas las Listas');
  // Favoritos is not part of the Lista activa: its name stays as the title of the Grupos.
  await expect(selector(page).getByTestId('list-title')).toHaveText('Deportes');

  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(tuned(page)).toHaveText('24 horas');
  await expect(number(page)).toHaveText('01');
  await expect(page.getByRole('region', { name: 'Canal actual' })).toContainText('En vivo', { timeout: 15_000 });
  expect(await storedValue(page, 'activePlaylist')).toBe(SPORTS_URL);

  // The Selector still shows Deportes as the Lista activa, and Favoritos marks the Channel as watched.
  await page.keyboard.press('Enter');
  await expect(selector(page).getByTestId('list-title')).toHaveText('Deportes');
  await expect(selector(page)).toContainText('Favoritos · todas las Listas');
  await expect(channels(page).getByRole('option').first()).toContainText('Viendo');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowDown'); // Todos: the Lista activa.
  await expect(channels(page)).toContainText('Deportes Uno');
  await expect(channels(page)).not.toContainText('Viendo');
  await expect(channels(page).getByTestId('row-list')).toHaveCount(0);
});

test('Favoritos of two Listas each keep their Lista; Zapping walks them in order and plays each from its own Lista', async ({ page }) => {
  await holdOk(page); // 24 horas, Chile.
  await addSports(page);
  await holdOk(page); // Deportes Uno, Deportes.
  await expect(page.getByTestId('favorite-pill')).toHaveText('★ Agregado a Favoritos');

  await openFavoritos(page);
  await expect(channels(page).getByRole('option')).toHaveCount(2);
  await expect(channels(page).getByTestId('row-list')).toHaveText(['Verteles Chile', 'Deportes']);
  await page.keyboard.press('ArrowRight'); // On Deportes Uno, the Channel on screen.
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  await expect(tuned(page)).toHaveText('24 horas');

  // CH up goes to the next Favorito, which plays from its own Lista; the active Lista does not change.
  await page.keyboard.press('PageDown');
  await expect(tuned(page)).toHaveText('Deportes Uno');
  await expect(number(page)).toHaveText('02');
  await page.keyboard.press('PageDown');
  await expect(tuned(page)).toHaveText('24 horas');
  expect(await storedValue(page, 'activePlaylist')).toBe(SPORTS_URL);
});

test('unmarking from Favoritos removes only that Lista\'s Favorito', async ({ page }) => {
  await holdOk(page);
  await addSports(page);
  await holdOk(page);

  await openFavoritos(page);
  await page.keyboard.press('ArrowRight'); // On Deportes Uno, the Channel on screen.
  await page.keyboard.press('ArrowUp');
  await holdOk(page); // 24 horas of Chile.

  await expect(channels(page).getByRole('option')).toHaveCount(1);
  await expect(channels(page)).toContainText('Deportes Uno');
  await expect(channels(page).getByTestId('row-list')).toHaveText('Deportes');
});

test('a Favorito saves only a small copy, never the Lista', async ({ page }) => {
  await holdOk(page);
  await expect.poll(() => storedValue(page, 'favorites')).toHaveLength(1);
  const saved = await storedValue(page, 'favorites');

  expect(JSON.stringify(saved).length).toBeLessThan(600);
  expect(saved).toMatchObject([{ key: '24 horas [cl]', copy: { name: '24 horas' } }]);
});

test('Favoritos saved by phase 2 (only keys) become Favoritos of Chile without loss', async ({ page }) => {
  await seedPhase2Favorites(page);
  await reloadAndWaitForLista(page);
  await expect(tuned(page)).toHaveText('24 horas');

  await openFavoritos(page);
  await expect(channels(page).getByRole('option')).toHaveCount(2);
  await expect(channels(page).getByTestId('row-list')).toHaveText(['Verteles Chile', 'Verteles Chile']);
  await expect(channels(page)).toContainText('Radio ADN');
  // The copy was completed when the Channels showed up in the Lista.
  await expect.poll(() => storedValue(page, 'favorites')).toMatchObject([{ copy: { name: '24 horas' } }, { copy: { name: 'Radio ADN' } }]);
});

test('Favoritos of phase 2 get their copy from the Lista saved on the device, without waiting for the network', async ({ page }) => {
  await seedPhase2Favorites(page);
  await listaOffline(page);
  await reloadAndWaitForLista(page);
  await expect(tuned(page)).toHaveText('24 horas');
  await expect.poll(() => storedValue(page, 'favorites')).toMatchObject([{ copy: { name: '24 horas' } }, { copy: { name: 'Radio ADN' } }]);
});

test('a Favorito of another Lista plays at startup before its Lista is loaded', async ({ page }) => {
  await holdOk(page);
  await addSports(page);
  await openFavoritos(page);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(tuned(page)).toHaveText('24 horas');
  await expect(form(page)).toHaveCount(0);
  await expect(mine(page)).toHaveCount(0);
  await expect.poll(() => storedLastChannel(page)).toMatchObject({ key: '24 horas [cl]' });

  await page.reload();
  await expect(tuned(page)).toHaveText('24 horas');
  // Zapping in Favoritos keeps working, from the copy.
  await page.keyboard.press('PageDown');
  await expect(tuned(page)).toHaveText('24 horas');
  expect(await storedValue(page, 'activePlaylist')).toBe(SPORTS_URL);
});
