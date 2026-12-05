import { expect, test, type Page } from '@playwright/test';
import { failStreams, serveLista, serveLogos, storedValue } from './support';

// Listas, Opciones del canal and Ajustes with a mouse (docs/tickets/fase-3/07-telefono-y-puntero.md).
const CHILE = 'https://raw.githubusercontent.com/Alplox/json-teles/refs/heads/main/channels.m3u';
const SPORTS_URL = 'https://lists.test/deportes.m3u';
const SPORTS = `#EXTM3U
#EXTINF:-1 tvg-id="dep1" group-title="sports",Deportes Uno
https://streams.test/d1.m3u8
#EXTINF:-1 tvg-id="dep2" group-title="sports",Deportes Dos
https://streams.test/d2.m3u8
`;
const headers = { 'access-control-allow-origin': '*' };

const selector = (page: Page) => page.getByRole('navigation', { name: 'Selector de canales' });
const channels = (page: Page) => selector(page).getByRole('listbox', { name: 'Canales' });
const groups = (page: Page) => selector(page).getByRole('listbox', { name: 'Grupos' });
const row = (page: Page, name: string) => channels(page).getByRole('option').filter({ hasText: name });
const mine = (page: Page) => page.getByRole('navigation', { name: 'Mis Listas' });
const settings = (page: Page) => page.getByRole('navigation', { name: 'Ajustes' });
const form = (page: Page) => page.getByRole('navigation', { name: 'Agregar por URL' });
const menu = (page: Page) => page.getByRole('menu');
const tuned = (page: Page) => page.getByRole('region', { name: 'Canal actual' }).getByRole('heading', { level: 1 });

test.beforeEach(async ({ page }) => {
  await serveLista(page);
  await serveLogos(page);
  await failStreams(page);
  await page.route('https://lists.test/**', (route) => route.fulfill({ body: SPORTS, headers }));
  await page.goto('/');
  await expect(tuned(page)).toHaveText('24 horas');
});

/** Two moves: the first only arrives, the second is a movement. Over the video, beside the Selector. */
async function openSelector(page: Page) {
  await page.mouse.move(1500, 300);
  await page.mouse.move(1520, 320);
  await page.getByRole('button', { name: 'Canales' }).click();
  await expect(selector(page)).toBeVisible();
}

async function openMyLists(page: Page) {
  await openSelector(page);
  await groups(page).getByRole('option', { name: 'Listas', exact: true }).click();
  await expect(mine(page)).toBeVisible();
}

test('Listas and Ajustes in the Grupos column open their views; hover fills the row; ✕ closes everything', async ({ page }) => {
  await openSelector(page);
  await groups(page).getByRole('option', { name: 'Ajustes', exact: true }).click();
  await expect(settings(page)).toBeVisible();
  await expect(selector(page)).toHaveCount(0);

  const entry = settings(page).getByRole('option', { name: /Acerca de/ });
  await entry.hover();
  await expect(entry).toHaveAttribute('aria-selected', 'true');
  await expect(entry).toHaveCSS('background-color', 'rgb(240, 138, 62)');

  await settings(page).getByRole('button', { name: 'Cerrar' }).click();
  await expect(settings(page)).toHaveCount(0);
  await expect(selector(page)).toHaveCount(0);

  await openMyLists(page);
  const chile = mine(page).getByRole('option', { name: /Chile/ });
  await chile.hover();
  await expect(chile).toHaveCSS('background-color', 'rgb(240, 138, 62)');
  await mine(page).getByRole('button', { name: 'Cerrar' }).click();
  await expect(mine(page)).toHaveCount(0);
});

test('‹ goes one step back: Ajustes → Canales ocultos → Ajustes → Selector', async ({ page }) => {
  await openSelector(page);
  await groups(page).getByRole('option', { name: 'Ajustes', exact: true }).click();
  await settings(page).getByRole('option', { name: /Canales ocultos/ }).click();
  await expect(settings(page)).toContainText('No tienes canales ocultos');

  await settings(page).getByRole('button', { name: 'Volver' }).click();
  await expect(settings(page).getByRole('option', { name: /Acerca de/ })).toBeVisible();
  await settings(page).getByRole('button', { name: 'Volver' }).click();
  await expect(selector(page)).toBeVisible();
});

test('Esc closes everything from any view', async ({ page }) => {
  await openMyLists(page);
  await page.keyboard.press('Escape');
  await expect(mine(page)).toHaveCount(0);
  await expect(selector(page)).toHaveCount(0);

  await openSelector(page);
  await groups(page).getByRole('option', { name: 'Ajustes', exact: true }).click();
  await page.keyboard.press('Escape');
  await expect(settings(page)).toHaveCount(0);
});

test('Agregar lista with the mouse, then choosing and deleting a Lista with its ⋯', async ({ page }) => {
  await openMyLists(page);
  await mine(page).getByRole('option', { name: /Agregar por URL/ }).click();
  await expect(form(page)).toBeVisible();
  await form(page).getByLabel('URL', { exact: true }).fill(SPORTS_URL);
  await form(page).getByRole('button', { name: 'Agregar', exact: true }).click();
  await expect(tuned(page)).toHaveText('Deportes Uno');
  // The Selector is open again, on the new Lista.
  await expect(selector(page)).toContainText('Lista de Deportes');

  await groups(page).getByRole('option', { name: 'Listas', exact: true }).click();
  await mine(page).getByRole('option', { name: /Chile/ }).click();
  await expect(tuned(page)).toHaveText('24 horas');

  await groups(page).getByRole('option', { name: 'Listas', exact: true }).click();
  await expect(mine(page)).toBeVisible();
  await mine(page).getByRole('option', { name: /Deportes/ }).hover();
  await mine(page).getByRole('button', { name: 'Opciones de Deportes' }).click();
  await expect(menu(page)).toContainText('Actualizar');
  await menu(page).getByRole('menuitem', { name: 'Eliminar' }).click();
  const confirm = page.getByRole('alertdialog', { name: 'Eliminar lista' });
  await expect(confirm).toContainText('¿Eliminar Deportes?');
  await confirm.getByRole('button', { name: 'Cancelar' }).click();
  await expect(mine(page).getByRole('option', { name: /Deportes/ })).toBeVisible();

  await mine(page).getByRole('option', { name: /Deportes/ }).hover();
  await mine(page).getByRole('button', { name: 'Opciones de Deportes' }).click();
  await menu(page).getByRole('menuitem', { name: 'Eliminar' }).click();
  await confirm.getByRole('button', { name: 'Eliminar' }).click();
  await expect(mine(page)).toContainText('Deportes eliminada');
  await expect(mine(page).getByRole('option', { name: /Deportes/ })).toHaveCount(0);
});

test('a click outside the options of a Lista closes them; Actualizar answers on the row', async ({ page }) => {
  await openMyLists(page);
  await mine(page).getByRole('option', { name: /Chile/ }).hover();
  await mine(page).getByRole('button', { name: 'Opciones de Chile' }).click();
  await expect(menu(page)).toBeVisible();
  await page.mouse.click(600, 700);
  await expect(menu(page)).toHaveCount(0);
  await expect(mine(page)).toBeVisible();

  await mine(page).getByRole('button', { name: 'Opciones de Chile' }).click();
  await menu(page).getByRole('menuitem', { name: 'Actualizar' }).click();
  await expect(mine(page)).toContainText('Ya está al día');
});

test('⋯ on a Channel row opens its options: Ocultar takes it off, a right click opens them too', async ({ page }) => {
  await openSelector(page);
  await row(page, 'Radio ADN').hover();
  await row(page, 'Radio ADN').getByRole('button', { name: 'Opciones del canal' }).click();

  await expect(menu(page)).toContainText('002 · Radio ADN');
  await expect(menu(page).getByRole('menuitem')).toHaveText(['Agregar a Favoritos', 'Ocultar canal', 'Formato de imagen: Original']);

  // A click outside closes the menu and leaves the Selector open.
  await page.getByTestId('menu-backdrop').click({ position: { x: 5, y: 5 } });
  await expect(menu(page)).toHaveCount(0);
  await expect(selector(page)).toBeVisible();

  await row(page, 'Agricultura TV').click({ button: 'right' });
  await expect(menu(page)).toContainText(/003 · agricultura tv/i);
  await menu(page).getByRole('menuitem', { name: 'Ocultar canal' }).click();
  await expect(row(page, 'Agricultura TV')).toHaveCount(0);
  await expect(page.getByTestId('favorite-pill')).toContainText('Canal oculto');
  await expect.poll(() => storedValue(page, `hidden:${CHILE}`)).toHaveLength(1);
  await expect(selector(page)).toBeVisible();

  // Favorito from the same menu.
  await row(page, 'Radio ADN').hover();
  await row(page, 'Radio ADN').getByRole('button', { name: 'Opciones del canal' }).click();
  await menu(page).getByRole('menuitem', { name: 'Agregar a Favoritos' }).click();
  await expect(row(page, 'Radio ADN').getByRole('button', { name: 'Quitar de Favoritos' })).toBeVisible();
  await expect(tuned(page)).toHaveText('24 horas');
});

test('Esc closes the options and the Selector together', async ({ page }) => {
  await openSelector(page);
  await row(page, 'Radio ADN').click({ button: 'right' });
  await expect(menu(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(selector(page)).toHaveCount(0);
});
