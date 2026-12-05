import { expect, test, type Locator, type Page } from '@playwright/test';
import { failStreams, serveLista, serveLogos, storedValue, swipe } from './support';

// Listas, Favoritos and Opciones del canal with a finger (docs/tickets/fase-3/07-telefono-y-puntero.md).
const CHILE = 'https://raw.githubusercontent.com/Alplox/json-teles/refs/heads/main/channels.m3u';
const SPORTS_URL = 'https://lists.test/deportes.m3u';
const SPORTS = `#EXTM3U
#EXTINF:-1 tvg-id="dep1" group-title="sports",Deportes Uno
https://streams.test/d1.m3u8
#EXTINF:-1 tvg-id="dep2" group-title="sports",Deportes Dos
https://streams.test/d2.m3u8
`;
const headers = { 'access-control-allow-origin': '*' };

test.beforeEach(async ({ page }) => {
  await serveLista(page);
  await serveLogos(page);
  await failStreams(page);
  await page.route('https://lists.test/**', (route) => route.fulfill({ body: SPORTS, headers }));
});

// A phone held upright: 390×844 CSS px, touch only.
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

const banner = (page: Page) => page.getByRole('region', { name: 'Canal actual' });
const tuned = (page: Page) => banner(page).getByRole('heading', { level: 1 });
const list = (page: Page) => page.getByRole('listbox', { name: 'Lista de canales' });
const row = (page: Page, name: string) => list(page).getByRole('option').filter({ hasText: name });
const chip = (page: Page, name: string) => page.getByRole('group', { name: 'Grupos de canales' }).getByRole('button', { name, exact: true });
const listButton = (page: Page) => page.getByRole('button', { name: /^Lista:/i });
const sheet = (page: Page) => page.getByRole('dialog');

/** At least 44 CSS px on both sides: a finger's target. */
async function expectFinger(locator: Locator) {
  const box = (await locator.boundingBox())!;
  expect(box.width).toBeGreaterThanOrEqual(44);
  expect(box.height).toBeGreaterThanOrEqual(44);
}

/** A finger held on `target` for `ms`: the browser sees real touch events, as on a phone. */
async function hold(page: Page, target: Locator, ms = 800) {
  const box = (await target.boundingBox())!;
  const cdp = await page.context().newCDPSession(page);
  const point = [{ x: box.x + 120, y: box.y + box.height / 2 }];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: point });
  await page.waitForTimeout(ms);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

async function addSports(page: Page) {
  await listButton(page).tap();
  await sheet(page).getByRole('button', { name: 'Agregar por URL' }).tap();
  await page.getByLabel('URL', { exact: true }).fill(SPORTS_URL);
  await sheet(page).getByRole('button', { name: 'Agregar', exact: true }).tap();
  await expect(sheet(page)).toHaveCount(0);
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(tuned(page)).toHaveText('24 horas');
});

test('one row has LISTA: CHILE ▾ on the left and compact ▲ ▼ on the right; the big buttons are gone', async ({ page }) => {
  await expect(listButton(page)).toContainText('Chile');
  await expect(page.getByText('Anterior', { exact: true })).toHaveCount(0);
  await expect(page.getByText('Siguiente', { exact: true })).toHaveCount(0);

  const lista = (await listButton(page).boundingBox())!;
  const previous = (await page.getByRole('button', { name: 'Canal anterior' }).boundingBox())!;
  const next = (await page.getByRole('button', { name: 'Canal siguiente' }).boundingBox())!;
  // One row: the Lista on the left, then ▲, then ▼ at the right edge.
  expect(previous.x).toBeGreaterThanOrEqual(lista.x + lista.width);
  expect(next.x).toBeGreaterThanOrEqual(previous.x + previous.width);
  expect(Math.abs(previous.y - lista.y)).toBeLessThan(2);
  expect(Math.abs(next.y - lista.y)).toBeLessThan(2);
  expect(next.x + next.width).toBeLessThanOrEqual(390 - 12);
  await expectFinger(listButton(page));
  await expectFinger(page.getByRole('button', { name: 'Canal anterior' }));
  await expectFinger(page.getByRole('button', { name: 'Canal siguiente' }));

  await page.getByRole('button', { name: 'Canal siguiente' }).tap();
  await expect(tuned(page)).toHaveText('Radio ADN');
  // The page never scrolls sideways.
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('the ★ Favoritos chip is set apart from the Lista’s own Grupos by a divider', async ({ page }) => {
  const favoritos = (await chip(page, 'Favoritos').boundingBox())!;
  const todos = (await chip(page, 'Todos').boundingBox())!;
  expect(todos.x).toBeGreaterThan(favoritos.x + favoritos.width + 4);
  await expect(page.getByRole('group', { name: 'Grupos de canales' }).locator('[role=presentation]')).toHaveCount(1);
});

test('LISTA ▾ opens a sheet with the Listas, Explorar listas, Agregar por URL and Ajustes; a tap outside, a swipe down and Back close it', { tag: '@chromium-only' }, async ({ page }) => {
  await listButton(page).tap();

  await expect(sheet(page)).toBeVisible();
  await expect(sheet(page)).toContainText('Mis listas');
  await expect(sheet(page)).toContainText('1 de 10');
  await expect(sheet(page)).toContainText('Chile');
  await expect(sheet(page).getByRole('button', { name: 'Agregar por URL' })).toBeVisible();
  await expect(sheet(page).getByRole('button', { name: 'Ajustes' })).toBeVisible();
  await expectFinger(sheet(page).getByRole('button', { name: 'Agregar por URL' }));
  await expectFinger(sheet(page).getByRole('button', { name: 'Opciones de Chile' }));

  // A tap on the video behind it.
  await page.touchscreen.tap(195, 40);
  await expect(sheet(page)).toHaveCount(0);

  // The browser's Back.
  await listButton(page).tap();
  await expect(sheet(page)).toBeVisible();
  await page.goBack();
  await expect(sheet(page)).toHaveCount(0);
  await expect(page).toHaveURL(/localhost:\d+\/$/);

  // Esc, for a keyboard on a tablet.
  await listButton(page).tap();
  await expect(sheet(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(sheet(page)).toHaveCount(0);

  // The grip dragged down (last: Chrome takes a tap right after a touch drag for the end of the drag).
  await listButton(page).tap();
  await expect(sheet(page)).toBeVisible();
  await page.waitForTimeout(400); // The sheet rises into place first.
  const grip = (await page.getByTestId('sheet-grip').boundingBox())!;
  await swipe(page, { x: grip.x + grip.width / 2, y: grip.y + 10 }, 220);
  await expect(sheet(page)).toHaveCount(0);
});

test('Agregar por URL takes a URL with the system keyboard; the new Lista plays its Channel 1 under the video', async ({ page }) => {
  await listButton(page).tap();
  await sheet(page).getByRole('button', { name: 'Agregar por URL' }).tap();

  // Real inputs, text big enough that no browser zooms in, the URL focused already.
  const url = page.getByLabel('URL', { exact: true });
  await expect(url).toBeFocused();
  await expect(url).toHaveAttribute('type', 'url');
  expect(await url.evaluate((input) => parseFloat(getComputedStyle(input).fontSize) * (390 / 720))).toBeGreaterThanOrEqual(16);

  await url.fill(SPORTS_URL);
  await expect(page.getByLabel(/Nombre/)).toHaveValue('Deportes');
  await sheet(page).getByRole('button', { name: 'Agregar', exact: true }).tap();

  await expect(sheet(page)).toHaveCount(0);
  await expect(tuned(page)).toHaveText('Deportes Uno');
  await expect(listButton(page)).toContainText('Deportes');
  await expect(row(page, 'Deportes Dos')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Canal actual' })).toBeVisible();
});

test('an invalid or unreachable URL says why and saves nothing', async ({ page }) => {
  await page.route('https://broken.test/**', (route) => route.fulfill({ body: 'no es una lista', headers }));
  await listButton(page).tap();
  await sheet(page).getByRole('button', { name: 'Agregar por URL' }).tap();

  await page.getByLabel('URL', { exact: true }).fill('ftp://lists.test/x.m3u');
  await sheet(page).getByRole('button', { name: 'Agregar', exact: true }).tap();
  await expect(sheet(page).getByRole('alert')).toContainText('La dirección no es válida');

  await page.getByLabel('URL', { exact: true }).fill('https://broken.test/x.m3u');
  await sheet(page).getByRole('button', { name: 'Agregar', exact: true }).tap();
  await expect(sheet(page).getByRole('alert')).toContainText('El archivo no es una lista M3U');

  await sheet(page).getByRole('button', { name: 'Cancelar' }).tap();
  await expect(sheet(page)).toContainText('1 de 10');
  await expect(sheet(page).getByRole('button', { name: /^Opciones de/ })).toHaveCount(1);
});

test('choosing another Lista makes it the active one and tunes its Channel 1', async ({ page }) => {
  await addSports(page);
  await expect(tuned(page)).toHaveText('Deportes Uno');

  await listButton(page).tap();
  await expect(sheet(page)).toContainText('2 de 10');
  await sheet(page).getByRole('button', { name: /^Chile/ }).tap();

  await expect(sheet(page)).toHaveCount(0);
  await expect(tuned(page)).toHaveText('24 horas');
  await expect(listButton(page)).toContainText('Chile');
});

test('Eliminar asks first, says how many Favoritos go, and then deletes the Lista; Cancelar leaves everything', async ({ page }) => {
  await addSports(page);
  await row(page, 'Deportes Dos').getByRole('button', { name: 'Agregar a Favoritos' }).tap();
  await listButton(page).tap();

  await sheet(page).getByRole('button', { name: 'Opciones de Deportes' }).tap();
  await sheet(page).getByRole('button', { name: 'Eliminar' }).tap();
  const confirm = sheet(page).getByRole('alertdialog', { name: 'Eliminar lista' });
  await expect(confirm).toContainText('¿Eliminar Deportes?');
  await expect(confirm).toContainText('Se quitará 1 Favorito de esta lista.');
  await expectFinger(confirm.getByRole('button', { name: 'Eliminar' }));

  await confirm.getByRole('button', { name: 'Cancelar' }).tap();
  await expect(sheet(page)).toContainText('2 de 10');

  await sheet(page).getByRole('button', { name: 'Opciones de Deportes' }).tap();
  await sheet(page).getByRole('button', { name: 'Eliminar' }).tap();
  await confirm.getByRole('button', { name: 'Eliminar' }).tap();

  await expect(sheet(page)).toContainText('1 de 10');
  await expect(sheet(page)).toContainText('Deportes eliminada');
  await expect(sheet(page).getByRole('button', { name: /^Opciones de/ })).toHaveCount(1);
  // The Lista it was watching is gone: Chile took over, from its Channel 1.
  await expect(tuned(page)).toHaveText('24 horas');
  await expect.poll(() => storedValue(page, 'favorites')).toEqual([]);
});

test('the last Lista cannot be deleted', async ({ page }) => {
  await listButton(page).tap();
  await sheet(page).getByRole('button', { name: 'Opciones de Chile' }).tap();
  await expect(sheet(page).getByRole('button', { name: 'Eliminar' })).toBeDisabled();
  await expect(sheet(page)).toContainText('No se puede eliminar la última lista');
});

test('Actualizar says it is up to date', async ({ page }) => {
  await listButton(page).tap();
  await sheet(page).getByRole('button', { name: 'Opciones de Chile' }).tap();
  await sheet(page).getByRole('button', { name: 'Actualizar' }).tap();
  await expect(sheet(page).getByRole('status')).toContainText('Ya está al día');
});

test('holding a Channel row opens its options in a sheet; Ocultar takes it off the list and Ajustes gives it back', { tag: '@chromium-only' }, async ({ page }) => {
  await hold(page, row(page, 'Radio ADN'));

  await expect(sheet(page)).toBeVisible();
  await expect(sheet(page)).toContainText('Canal 002');
  await expect(sheet(page)).toContainText('Radio ADN');
  await expect(sheet(page).getByRole('button')).toHaveText(['Agregar a Favoritos', 'Ocultar canal', 'Formato de imagen: Original']);
  await expectFinger(sheet(page).getByRole('button', { name: 'Ocultar canal' }));
  // Holding did not tune the Channel, and lifting the finger did not close the sheet.
  await expect(tuned(page)).toHaveText('24 horas');

  await sheet(page).getByRole('button', { name: 'Ocultar canal' }).tap();
  await expect(sheet(page)).toHaveCount(0);
  await expect(row(page, 'Radio ADN')).toHaveCount(0);
  await expect(page.getByTestId('favorite-pill')).toContainText('Canal oculto');
  await expect.poll(() => storedValue(page, `hidden:${CHILE}`)).toHaveLength(1);

  // Ajustes → Canales ocultos → Mostrar.
  await listButton(page).tap();
  await sheet(page).getByRole('button', { name: 'Ajustes' }).tap();
  await expect(sheet(page)).toContainText('Acerca de');
  await sheet(page).getByRole('button', { name: /Canales ocultos/ }).tap();
  await expect(sheet(page).getByRole('option', { name: /Radio ADN/ })).toBeVisible();
  await sheet(page).getByRole('option', { name: /Radio ADN/ }).tap();
  await expect(sheet(page)).toContainText('No tienes canales ocultos');
  await page.keyboard.press('Escape');
  await expect(row(page, 'Radio ADN')).toBeVisible();
});

test('holding a Channel row marks a Favorito from the sheet, and the ★ stays on the row', { tag: '@chromium-only' }, async ({ page }) => {
  await hold(page, row(page, 'Radio ADN'));
  await sheet(page).getByRole('button', { name: 'Agregar a Favoritos' }).tap();
  await expect(sheet(page)).toHaveCount(0);
  await expect(row(page, 'Radio ADN').getByRole('button', { name: 'Quitar de Favoritos' })).toBeVisible();

  await hold(page, row(page, 'Radio ADN'));
  await expect(sheet(page).getByRole('button', { name: 'Quitar de Favoritos' })).toBeVisible();
  await page.touchscreen.tap(195, 40);
  await expect(sheet(page)).toHaveCount(0);
});

test('in Favoritos a row shows its Lista small, and its options only offer Quitar', { tag: '@chromium-only' }, async ({ page }) => {
  await addSports(page);
  await row(page, 'Deportes Dos').getByRole('button', { name: 'Agregar a Favoritos' }).tap();
  await chip(page, 'Favoritos').tap();

  await expect(row(page, 'Deportes Dos').getByTestId('row-list')).toHaveText('Deportes');
  await hold(page, row(page, 'Deportes Dos'));
  await expect(sheet(page).getByRole('button')).toHaveText(['Quitar de Favoritos', 'Formato de imagen: Original']);
});

test('a plain tap on a row still tunes it, and a scroll does not open options', { tag: '@chromium-only' }, async ({ page }) => {
  await row(page, 'Agricultura TV').tap();
  await expect(tuned(page)).toHaveText(/agricultura tv/i);
  await swipe(page, { x: 195, y: 700 }, -200);
  await expect(sheet(page)).toHaveCount(0);
});
