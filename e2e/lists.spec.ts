import { expect, test, type Page } from '@playwright/test';
import { playStreams, serveLista, serveLogos, storedValue } from './support';

// Mis Listas and Agregar lista with the keyboard (docs/tickets/fase-3/02-agregar-lista-por-url-tv.md).
const SPORTS_URL = 'https://lists.test/deportes.m3u';
const SPORTS = `#EXTM3U
#EXTINF:-1 tvg-id="dep1" group-title="sports",Deportes Uno
https://streams.test/d1.m3u8
#EXTINF:-1 tvg-id="dep2" group-title="sports",Deportes Dos
https://streams.test/d2.m3u8
`;

const selector = (page: Page) => page.getByRole('navigation', { name: 'Selector de canales' });
const mine = (page: Page) => page.getByRole('navigation', { name: 'Mis Listas' });
const form = (page: Page) => page.getByRole('navigation', { name: 'Agregar por URL' });
const tuned = (page: Page) => page.getByRole('region', { name: 'Canal actual' }).getByRole('heading', { level: 1 });
const number = (page: Page) => page.getByTestId('banner-number');

/** Lists served locally: a good one, one that is down and one that is a web page. */
async function serveSports(page: Page) {
  await page.route('https://lists.test/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    const headers = { 'access-control-allow-origin': '*' };
    if (path === '/deportes.m3u') return route.fulfill({ body: SPORTS, headers });
    if (path === '/pagina.m3u') return route.fulfill({ body: '<html><body>Hola</body></html>', headers });
    return route.fulfill({ status: 503, headers });
  });
}

/** OK → Left (Grupos) → Down to the end (Listas) → OK. */
async function openMyLists(page: Page) {
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowLeft');
  for (let i = 0; i < 12; i++) await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowUp'); // clamped on Ajustes, the last entry: Listas is one up
  await page.keyboard.press('Enter');
  await expect(mine(page)).toBeVisible();
}

async function openForm(page: Page) {
  await openMyLists(page);
  await page.keyboard.press('ArrowDown'); // Explorar listas
  await page.keyboard.press('ArrowDown'); // Agregar por URL
  await page.keyboard.press('Enter');
  await expect(form(page)).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await serveLista(page);
  await serveLogos(page);
  await playStreams(page);
  await serveSports(page);
  await page.goto('/');
  await expect(tuned(page)).toHaveText('24 horas');
  await expect(page.getByRole('region', { name: 'Canal actual' })).toContainText('En vivo', { timeout: 15_000 });
});

test('the Selector shows ★ Favoritos, the Lista activa apart with its Grupos, and Listas and Ajustes at the bottom', async ({ page }) => {
  await page.keyboard.press('Enter');
  const groups = selector(page).getByRole('listbox', { name: 'Grupos' });
  await expect(groups.getByRole('option').first()).toContainText('Favoritos');
  await expect(groups.getByTestId('list-title')).toHaveText('Verteles Chile');
  await expect(groups.getByRole('option').nth(-2)).toHaveText('Listas');
  await expect(groups.getByRole('option').last()).toHaveText('Ajustes');
  await expect(selector(page)).toContainText('Lista de Verteles Chile');
});

test('Listas opens Mis Listas: the saved Listas with ACTIVA and their Channels, and the two entries to add more', async ({ page }) => {
  await openMyLists(page);
  await expect(mine(page)).toContainText('1 de 10');
  const chile = mine(page).getByRole('option', { name: /Verteles Chile/ });
  await expect(chile).toContainText('Activa');
  await expect(chile).toContainText('106 canales');
  const explore = mine(page).getByRole('option', { name: /Explorar listas/ });
  await expect(explore).toContainText('Elige un país y mira sus canales');
  await expect(explore).toHaveAttribute('aria-selected', 'false');
  const byUrl = mine(page).getByRole('option', { name: /Agregar por URL/ });
  await expect(byUrl).toContainText('Si tienes el enlace de una lista');
  await page.keyboard.press('ArrowDown');
  await expect(explore).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('ArrowDown');
  await expect(byUrl).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await expect(mine(page)).toContainText('Volver');
});

test('adding a Lista by URL makes it active, tunes its Channel 1, and it is remembered on reopening', async ({ page }) => {
  await openForm(page);
  await page.keyboard.type(SPORTS_URL);
  // The name is proposed from the URL.
  await expect(form(page).getByLabel(/Nombre/)).toHaveValue('Deportes');

  await page.keyboard.press('Enter'); // URL → Nombre
  await page.keyboard.press('Enter'); // submit

  await expect(selector(page)).toBeVisible();
  await expect(selector(page).getByTestId('list-title')).toHaveText('Deportes');
  await expect(tuned(page)).toHaveText('Deportes Uno');
  await expect(number(page)).toHaveText('001');
  await expect(selector(page).getByRole('listbox', { name: 'Canales' }).locator('[aria-selected="true"]')).toContainText('Viendo');
  expect(await storedValue(page, 'activePlaylist')).toBe(SPORTS_URL);

  await page.reload();
  await expect(tuned(page)).toHaveText('Deportes Uno');
  await page.keyboard.press('Enter');
  await expect(selector(page).getByTestId('list-title')).toHaveText('Deportes');
  await expect(selector(page)).toContainText('2 canales');
});

test('a URL that is down says "No se pudo descargar la lista" and saves nothing', async ({ page }) => {
  await openForm(page);
  await page.keyboard.type('https://lists.test/caida.m3u');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');

  await expect(form(page).getByRole('alert')).toContainText('No se pudo descargar la lista');
  await expect(tuned(page)).toHaveText('24 horas');
  expect(await storedValue(page, 'playlist:https://lists.test/caida.m3u')).toBeUndefined();
  expect(await storedValue(page, 'activePlaylist')).not.toBe('https://lists.test/caida.m3u');
  expect(await storedValue(page, 'playlists')).toHaveLength(1);
});

test('a file that is not an M3U says "El archivo no es una lista M3U" and saves nothing', async ({ page }) => {
  await openForm(page);
  await page.keyboard.type('https://lists.test/pagina.m3u');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');

  await expect(form(page).getByRole('alert')).toContainText('El archivo no es una lista M3U');
  expect(await storedValue(page, 'playlist:https://lists.test/pagina.m3u')).toBeUndefined();
  expect(await storedValue(page, 'playlists')).toHaveLength(1);
});

test('a repeated URL is refused', async ({ page }) => {
  await openForm(page);
  await page.keyboard.type('https://nicosmico.github.io/verteles/chile/chile.m3u');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(form(page).getByRole('alert')).toContainText('Esa lista ya está agregada');
});

test('typing in the URL field never reaches the app: digits do not jump Channels, "?" does not open Diagnóstico, Backspace edits', async ({ page }) => {
  await openForm(page);
  await page.keyboard.type('12?3');
  await page.keyboard.press('Backspace');
  await expect(form(page).getByLabel('URL', { exact: true })).toHaveValue('12?');
  await expect(form(page)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Diagnóstico' })).toHaveCount(0);
  await expect(number(page)).toHaveText('001');
});

test('the URL field has the focus when the form opens, so a keyboard types at once', async ({ page }) => {
  await openForm(page);
  await expect(form(page).getByLabel('URL', { exact: true })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(form(page).getByLabel(/Nombre/)).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(form(page).getByRole('button', { name: 'Agregar' })).toBeFocused();
});

test('Back in Mis Listas closes everything and leaves the video; ◀ goes back to the Selector', async ({ page }) => {
  await openMyLists(page);
  await page.keyboard.press('ArrowLeft');
  await expect(mine(page)).toHaveCount(0);
  await expect(selector(page)).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(mine(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(mine(page)).toHaveCount(0);
  await expect(selector(page)).toHaveCount(0);
  await expect(tuned(page)).toHaveText('24 horas');
});

test('Back in Agregar por URL cancels and returns to Listas, without losing the Selector behind', async ({ page }) => {
  await openForm(page);
  await page.keyboard.type(SPORTS_URL);
  await expect(form(page)).toContainText('Cancelar');
  await page.keyboard.press('Escape');
  await expect(form(page)).toHaveCount(0);
  await expect(mine(page)).toBeVisible();
  // Nothing was saved.
  expect(await storedValue(page, 'playlists')).toHaveLength(1);
  await page.keyboard.press('Escape');
  await expect(mine(page)).toHaveCount(0);
});

test('choosing a Lista in Mis Listas makes it active and tunes its Channel 1; Zapping goes back to Todos', async ({ page }) => {
  await openForm(page);
  await page.keyboard.type(SPORTS_URL);
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(tuned(page)).toHaveText('Deportes Uno');

  // Back to Chile: Listas → first row.
  await page.keyboard.press('ArrowLeft');
  for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowUp'); // clamped on Ajustes: Listas is one up
  await page.keyboard.press('Enter');
  await expect(mine(page)).toBeVisible();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');

  await expect(tuned(page)).toHaveText('24 horas');
  await expect(number(page)).toHaveText('001');
  await expect(selector(page).getByTestId('list-title')).toHaveText('Verteles Chile');
  expect(await storedValue(page, 'activePlaylist')).toBe('https://nicosmico.github.io/verteles/chile/chile.m3u');
  // Zapping walks the whole of Chile again.
  await page.keyboard.press('Escape');
  await page.keyboard.press('PageUp');
  await expect(number(page)).toHaveText('002');
});

test('Back while a Lista is opening cancels it: the active Lista and the Channel never change', async ({ page }) => {
  await openForm(page);
  await page.keyboard.type(SPORTS_URL);
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(tuned(page)).toHaveText('Deportes Uno');
  // Back to Chile, then forget Deportes' saved copy and make its download slow.
  await page.keyboard.press('ArrowLeft');
  for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowUp'); // clamped on Ajustes: Listas is one up
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  await expect(tuned(page)).toHaveText('24 horas');
  await page.evaluate(
    (key) =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open('verteles');
        open.onsuccess = () => {
          const tx = open.result.transaction('kv', 'readwrite');
          tx.objectStore('kv').delete(key);
          tx.oncomplete = () => (open.result.close(), resolve());
        };
      }),
    `playlist:${SPORTS_URL}`,
  );
  await page.route('https://lists.test/deportes.m3u', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.fulfill({ body: SPORTS, headers: { 'access-control-allow-origin': '*' } }).catch(() => {});
  });

  await page.keyboard.press('Escape');
  await expect(selector(page)).toHaveCount(0);
  await openMyLists(page);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(mine(page)).toContainText('Abriendo');
  await page.keyboard.press('Escape');
  await expect(mine(page)).toHaveCount(0);
  await page.waitForTimeout(2500);
  await expect(tuned(page)).toHaveText('24 horas');
  await expect(selector(page)).toHaveCount(0);
  expect(await storedValue(page, 'activePlaylist')).toBe('https://nicosmico.github.io/verteles/chile/chile.m3u');
});
