import { expect, test, type Page } from '@playwright/test';
import { playStreams, serveLista, serveLogos, storedLastChannel, storedValue } from './support';

// Eliminar y actualizar Listas con el teclado (docs/tickets/fase-3/04-eliminar-y-actualizar-listas.md).
const SPORTS_URL = 'https://lists.test/deportes.m3u';
const SPORTS = `#EXTM3U
#EXTINF:-1 tvg-id="dep1" group-title="sports",Deportes Uno
https://streams.test/d1.m3u8
#EXTINF:-1 tvg-id="dep2" group-title="sports",Deportes Dos
https://streams.test/d2.m3u8
`;
const SPORTS_MORE = `${SPORTS}#EXTINF:-1 tvg-id="dep3" group-title="sports",Deportes Tres
https://streams.test/d3.m3u8
`;
const headers = { 'access-control-allow-origin': '*' };

const selector = (page: Page) => page.getByRole('navigation', { name: 'Selector de canales' });
const mine = (page: Page) => page.getByRole('navigation', { name: 'Mis Listas' });
const form = (page: Page) => page.getByRole('navigation', { name: 'Agregar por URL' });
const menu = (page: Page) => page.getByRole('menu');
const confirm = (page: Page) => page.getByRole('alertdialog', { name: 'Eliminar lista' });
const tuned = (page: Page) => page.getByRole('region', { name: 'Canal actual' }).getByRole('heading', { level: 1 });
const number = (page: Page) => page.getByTestId('banner-number');

async function holdOk(page: Page) {
  await page.keyboard.down('Enter');
  await page.waitForTimeout(1000);
  await page.keyboard.up('Enter');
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

/** Adds the Deportes Lista: it becomes the active one; the Selector is closed afterwards. */
async function addSports(page: Page) {
  await openMyLists(page);
  await page.keyboard.press('ArrowDown'); // Explorar listas
  await page.keyboard.press('ArrowDown'); // Agregar por URL
  await page.keyboard.press('Enter');
  await expect(form(page)).toBeVisible();
  await page.keyboard.type(SPORTS_URL);
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(tuned(page)).toHaveText('Deportes Uno');
  await page.keyboard.press('Escape');
  await expect(selector(page)).toHaveCount(0);
}

/** In Mis Listas (opened on the active Lista) moves to row `at`, opens its options. */
async function optionsOf(page: Page, from: number, at: number) {
  const key = at > from ? 'ArrowDown' : 'ArrowUp';
  for (let i = 0; i < Math.abs(at - from); i++) await page.keyboard.press(key);
  await page.keyboard.press('ArrowRight');
  await expect(menu(page)).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await serveLista(page);
  await serveLogos(page);
  await playStreams(page);
  await page.route('https://lists.test/**', (route) => route.fulfill({ body: SPORTS, headers }));
  await page.goto('/');
  await expect(tuned(page)).toHaveText('24 horas');
  await expect(page.getByRole('region', { name: 'Canal actual' })).toContainText('En vivo', { timeout: 15_000 });
});

test('▶ on a Lista opens Actualizar and Eliminar beside it; ◀ closes them; Back closes everything and leaves the video', async ({ page }) => {
  await addSports(page);
  await openMyLists(page);
  await expect(mine(page)).toContainText('Cerrar todo');
  await page.keyboard.press('ArrowRight');
  await expect(menu(page)).toBeVisible();
  await expect(menu(page).getByRole('menuitem', { name: 'Actualizar' })).toBeVisible();
  await expect(menu(page).getByRole('menuitem', { name: 'Eliminar' })).toBeVisible();
  await expect(mine(page)).toContainText('Back');
  await expect(mine(page)).toContainText('Cerrar todo');

  await page.keyboard.press('ArrowLeft');
  await expect(menu(page)).toHaveCount(0);
  await expect(mine(page)).toBeVisible();

  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Escape');
  await expect(mine(page)).toHaveCount(0);
  await expect(selector(page)).toHaveCount(0);
  await expect(tuned(page)).toHaveText('Deportes Uno');
});

test('Eliminar asks in a full-panel confirmation with the Favoritos count, focused on Cancelar; confirming deletes the Lista, its copy and its Favoritos', async ({ page }) => {
  await holdOk(page); // a Favorito of Chile stays
  await addSports(page);
  await holdOk(page); // a Favorito of Deportes goes with it
  await expect(page.getByTestId('favorite-pill')).toHaveText('★ Agregado a Favoritos');
  await expect.poll(() => storedValue(page, 'favorites').then((f) => (f as unknown[]).length)).toBe(2);

  await openMyLists(page);
  await optionsOf(page, 1, 1);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(confirm(page)).toContainText('¿Eliminar Deportes?');
  await expect(confirm(page)).toContainText('Se quitará 1 Favorito de esta lista.');
  await expect(confirm(page).getByRole('button', { name: 'Cancelar' })).toHaveAttribute('data-focused', 'true');

  // OK on Cancelar: nothing happens.
  await page.keyboard.press('Enter');
  await expect(confirm(page)).toHaveCount(0);
  expect(await storedValue(page, 'playlists')).toHaveLength(2);

  await optionsOf(page, 1, 1);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowUp');
  await expect(confirm(page).getByRole('button', { name: 'Eliminar' })).toHaveAttribute('data-focused', 'true');
  await page.keyboard.press('Enter');

  // The active Lista was deleted: Chile takes over and its Channel 1 is tuned.
  await expect(mine(page)).toContainText('Deportes eliminada · Ahora ves Verteles Chile');
  await expect(mine(page).getByRole('option', { name: /Deportes/ })).toHaveCount(0);
  await expect(mine(page)).toContainText('1 de 10');
  await expect(tuned(page)).toHaveText('24 horas');
  await expect(number(page)).toHaveText('001');
  expect(await storedValue(page, 'playlists')).toHaveLength(1);
  expect(await storedValue(page, 'activePlaylist')).toBe('https://nicosmico.github.io/verteles/chile/chile.m3u');
  expect(await storedValue(page, 'favorites')).toHaveLength(1);
  // No orphan text left in Storage.
  expect(await storedValue(page, `playlist:${SPORTS_URL}`)).toBeUndefined();
  expect(await storedValue(page, `hidden:${SPORTS_URL}`)).toBeUndefined();

  // Still usable: Back closes everything and the video stays.
  await page.keyboard.press('Escape');
  await expect(selector(page)).toHaveCount(0);
  await expect(tuned(page)).toHaveText('24 horas');
});

test('without Favoritos the confirmation leaves that sentence out; ◀ ▶ move between the buttons and Back is Cancelar', async ({ page }) => {
  await addSports(page);
  await openMyLists(page);
  await optionsOf(page, 1, 0); // Chile, not the active one
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(confirm(page)).toContainText('¿Eliminar Verteles Chile?');
  await expect(confirm(page)).not.toContainText('Favorito');
  await expect(mine(page)).toContainText('Cancelar');

  // ◀ moves to Eliminar and keeps the question open; ▶ goes back to Cancelar.
  await page.keyboard.press('ArrowLeft');
  await expect(confirm(page).getByRole('button', { name: 'Eliminar' })).toHaveAttribute('data-focused', 'true');
  await page.keyboard.press('ArrowRight');
  await expect(confirm(page).getByRole('button', { name: 'Cancelar' })).toHaveAttribute('data-focused', 'true');

  // Back is Cancelar: back to Mis Listas, nothing deleted, the video stays covered by the panel.
  await page.keyboard.press('Escape');
  await expect(confirm(page)).toHaveCount(0);
  await expect(mine(page)).toBeVisible();
  expect(await storedValue(page, 'playlists')).toHaveLength(2);
  await expect(tuned(page)).toHaveText('Deportes Uno');
});

test.describe('on the TV (Tizen user agent)', () => {
  test.use({ userAgent: 'Mozilla/5.0 (SMART-TV; LINUX; Tizen 6.5) AppleWebKit/537.36 (KHTML, like Gecko) 85.0.4183.93/6.5 TV Safari/537.36' });

  test('▶ opens the options as an overlay: the panel and its rows do not move or resize', async ({ page }) => {
    await addSports(page);
    await openMyLists(page);
    const rows = mine(page).getByRole('option');
    const boxes = async () => ({ panel: await mine(page).boundingBox(), rows: await Promise.all([0, 1].map((i) => rows.nth(i).boundingBox())) });
    const shots = '/tmp/claude-0/-home-user-verteles/4c77cf80-8534-56d1-914f-c3e73fd2d785/scratchpad/selector-fix';
    await page.screenshot({ path: `${shots}/listas-options-before.png` });
    const before = await boxes();

    await page.keyboard.press('ArrowRight');
    await expect(menu(page)).toBeVisible();
    await page.screenshot({ path: `${shots}/listas-options-after.png` });

    expect(await boxes()).toEqual(before);
    // Outside the panel's right edge, over the video.
    const panel = before.panel!;
    expect((await menu(page).boundingBox())!.x).toBeGreaterThanOrEqual(panel.x + panel.width);
  });

  test('options → Eliminar → ◀ moves focus to Eliminar → OK deletes the Lista', async ({ page }) => {
    await addSports(page);
    await openMyLists(page);
    await optionsOf(page, 1, 0); // Chile, not the active one
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(confirm(page).getByRole('button', { name: 'Cancelar' })).toHaveAttribute('data-focused', 'true');

    await page.keyboard.press('ArrowLeft');
    await expect(confirm(page).getByRole('button', { name: 'Eliminar' })).toHaveAttribute('data-focused', 'true');
    await page.keyboard.press('Enter');

    await expect(mine(page)).toContainText('Verteles Chile eliminada');
    expect(await storedValue(page, 'playlists')).toHaveLength(1);
  });
});

test('deleting a Lista that is not the active one leaves the video and the active Lista alone', async ({ page }) => {
  await addSports(page);
  await openMyLists(page);
  await optionsOf(page, 1, 0); // Chile
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');

  await expect(mine(page)).toContainText('Verteles Chile eliminada');
  await expect(mine(page).getByRole('option', { name: /Verteles Chile/ })).toHaveCount(0);
  await expect(tuned(page)).toHaveText('Deportes Uno');
  expect(await storedValue(page, 'activePlaylist')).toBe(SPORTS_URL);
  expect(await storedValue(page, 'playlists')).toHaveLength(1);
  expect(await storedValue(page, 'playlist:https://nicosmico.github.io/verteles/chile/chile.m3u')).toBeUndefined();
});

test('the last Lista does not offer Eliminar: it is dimmed with the reason and cannot be reached', async ({ page }) => {
  await openMyLists(page);
  await page.keyboard.press('ArrowRight');
  await expect(menu(page)).toContainText('No se puede eliminar la última lista');
  await expect(menu(page).getByRole('menuitem', { name: 'Eliminar' })).toHaveAttribute('aria-disabled', 'true');
  await page.keyboard.press('ArrowDown');
  await expect(menu(page).getByRole('menuitem', { name: 'Actualizar' })).toHaveAttribute('data-focused', 'true');
  await page.keyboard.press('Enter');
  // OK was on Actualizar, never on Eliminar.
  await expect(confirm(page)).toHaveCount(0);
  expect(await storedValue(page, 'playlists')).toHaveLength(1);
});

test('Actualizar says "Ya está al día" when nothing changed, and "Lista actualizada" when it did, without moving the Channel on screen', async ({ page }) => {
  await addSports(page);
  await openMyLists(page);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(mine(page)).toContainText('Ya está al día');
  await expect(menu(page)).toHaveCount(0);

  await page.route(SPORTS_URL, (route) => route.fulfill({ body: SPORTS_MORE, headers }));
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(mine(page)).toContainText('Lista actualizada · 3 canales');
  await expect(mine(page).getByRole('option', { name: /Deportes/ })).toContainText('3 canales');
  await expect(tuned(page)).toHaveText('Deportes Uno');
  expect(await storedValue(page, 'playlist:' + SPORTS_URL)).toMatchObject({ text: SPORTS_MORE });

  // The Selector behind is rebuilt on the new Channels.
  await page.keyboard.press('ArrowLeft');
  await expect(selector(page).getByRole('listbox', { name: 'Canales' })).toContainText('Deportes Tres');
});

test('a failed Actualizar says so, says the copy was kept, and touches nothing', async ({ page }) => {
  await addSports(page);
  await openMyLists(page);
  await page.route(SPORTS_URL, (route) => route.fulfill({ status: 503, headers }));
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(mine(page).getByRole('alert')).toContainText('No se pudo actualizar la lista');
  await expect(mine(page).getByRole('alert')).toContainText('Se mantiene la copia anterior');
  expect(await storedValue(page, 'playlist:' + SPORTS_URL)).toMatchObject({ text: SPORTS });
  await expect(tuned(page)).toHaveText('Deportes Uno');
});

test('while Actualizar works the row says so, and the keys keep responding', async ({ page }) => {
  await addSports(page);
  await openMyLists(page);
  await page.route(SPORTS_URL, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1200));
    await route.fulfill({ body: SPORTS_MORE, headers }).catch(() => {});
  });
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(mine(page)).toContainText('Actualizando');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowRight'); // options stay closed while a Lista works
  await expect(menu(page)).toHaveCount(0);
  await expect(mine(page)).toContainText('Lista actualizada', { timeout: 5000 });
});

test('only the Lista activa is downloaded again when the app opens', async ({ page }) => {
  await addSports(page);
  // Back to Chile as the active one.
  await openMyLists(page);
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  await expect(tuned(page)).toHaveText('24 horas');

  const requested: string[] = [];
  page.on('request', (request) => {
    if (request.url().startsWith('https://lists.test/')) requested.push(request.url());
  });
  await expect.poll(() => storedLastChannel(page)).toMatchObject({ key: '24 horas [cl]' });
  await page.reload();
  await expect(tuned(page)).toHaveText('24 horas');
  await expect(page.getByRole('region', { name: 'Canal actual' })).toContainText('En vivo', { timeout: 15_000 });
  await page.waitForTimeout(500);
  expect(requested).toEqual([]);
});
