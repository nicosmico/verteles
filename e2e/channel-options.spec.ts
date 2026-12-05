import { expect, test, type Page } from '@playwright/test';
import { playStreams, serveLista, serveLogos, storedValue } from './support';

// Opciones del canal y Canales ocultos (docs/tickets/fase-3/05-opciones-del-canal-y-ocultar.md).
const CHILE = 'https://raw.githubusercontent.com/Alplox/json-teles/refs/heads/main/channels.m3u';
const selector = (page: Page) => page.getByRole('navigation', { name: 'Selector de canales' });
const channels = (page: Page) => selector(page).getByRole('listbox', { name: 'Canales' });
const focusedRow = (page: Page) => channels(page).locator('[aria-selected="true"]');
const menu = (page: Page) => selector(page).getByRole('menu', { name: 'Opciones del canal' });
const focusedOption = (page: Page) => menu(page).locator('[aria-current="true"]');
const tuned = (page: Page) => page.getByRole('region', { name: 'Canal actual' }).getByRole('heading', { level: 1 });
const notice = (page: Page) => page.getByTestId('favorite-pill');

/** Mantener OK: Enter held past the hold time. */
async function holdOk(page: Page) {
  await page.keyboard.down('Enter');
  await page.waitForTimeout(1000);
  await page.keyboard.up('Enter');
}

test.beforeEach(async ({ page }) => {
  await serveLista(page);
  await serveLogos(page);
  await playStreams(page);
  await page.goto('/');
  await expect(tuned(page)).toHaveText('24 horas');
  await expect(page.getByTestId('banner-number')).toHaveText('001');
  await expect(page.getByRole('region', { name: 'Canal actual' })).toContainText('En vivo', { timeout: 15_000 });
});

test('Right opens the options of the focused Channel and Left closes them, leaving the Selector open', async ({ page }) => {
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowDown');
  await expect(focusedRow(page)).toContainText('Radio ADN');

  await page.keyboard.press('ArrowRight');

  await expect(menu(page)).toContainText('002 · Radio ADN');
  await expect(focusedOption(page)).toHaveText('Agregar a Favoritos');
  await expect(menu(page).getByRole('menuitem')).toHaveText(['Agregar a Favoritos', 'Ocultar canal', 'Formato de imagen: Original']);
  // The legend follows the menu, and stays on one line.
  await expect(selector(page).locator('footer')).toContainText('Elegir');
  await expect(selector(page).locator('footer')).toContainText('Cerrar todo');

  await page.keyboard.press('ArrowLeft');

  await expect(menu(page)).toHaveCount(0);
  await expect(selector(page)).toBeVisible();
  await expect(focusedRow(page)).toContainText('Radio ADN');
});

test('the Selector legend reads OK Ver, ▶ Opciones, ◀ Grupos and Back Cerrar todo on a single line', async ({ page }) => {
  await page.keyboard.press('Enter');

  const footer = selector(page).locator('footer');
  await expect(footer).toContainText('Recorrer');
  await expect(footer).toContainText('Ver');
  await expect(footer).toContainText('Opciones');
  await expect(footer).toContainText('Grupos');
  await expect(footer).toContainText('Cerrar todo');
  const { height, lineHeight } = await footer.evaluate((el) => ({ height: el.getBoundingClientRect().height, lineHeight: parseFloat(getComputedStyle(el).lineHeight) || 0 }));
  expect(height).toBeLessThan((lineHeight || 40) * 2);
});

test('Agregar a Favoritos from the menu marks it, and the menu then says Quitar de Favoritos', async ({ page }) => {
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');

  await expect(notice(page)).toHaveText('★ Agregado a Favoritos');
  await expect(menu(page)).toHaveCount(0);
  await expect(selector(page)).toBeVisible();

  await page.keyboard.press('ArrowRight');
  await expect(focusedOption(page)).toHaveText('Quitar de Favoritos');
  await page.keyboard.press('Enter');
  await expect(notice(page)).toHaveText('Quitado de Favoritos');
});

test('holding OK still marks a Favorito without opening the menu', async ({ page }) => {
  await page.keyboard.press('Enter');
  await holdOk(page);

  await expect(notice(page)).toHaveText('★ Agregado a Favoritos');
  await expect(menu(page)).toHaveCount(0);
  await expect(selector(page)).toBeVisible();
});

test('Ocultar canal removes it from the Selector, keeps the other numbers and the focus row, and says where to get it back', async ({ page }) => {
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowDown');
  await expect(focusedOption(page)).toHaveText('Ocultar canal');

  await page.keyboard.press('Enter');

  await expect(notice(page)).toHaveText('Canal oculto · Recupéralo en Ajustes');
  await expect(menu(page)).toHaveCount(0);
  await expect(channels(page)).not.toContainText('Radio ADN');
  // The row that held it now holds the next Channel, with its own number (002 is a gap).
  await expect(focusedRow(page)).toContainText('003');
  await expect(channels(page).locator('[role="option"]').first()).toContainText('001');
  await expect(channels(page).locator('[role="option"]').nth(1)).toContainText('003');
});

test('Zapping skips a hidden Channel, and its number says "No existe"', async ({ page }) => {
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(notice(page)).toHaveText('Canal oculto · Recupéralo en Ajustes');
  await page.keyboard.press('Escape');
  await expect(selector(page)).toHaveCount(0);
  await expect(tuned(page)).toHaveText('24 horas');

  await page.keyboard.press('ArrowUp'); // Next.
  await expect(page.getByTestId('banner-number')).toHaveText('003');

  await page.keyboard.press('2');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('number-panel')).toHaveText('No existe el canal 2');
  await expect(page.getByTestId('banner-number')).toHaveText('003');
});

test('hiding the Channel on screen does not cut it, and Zapping goes on from its place', async ({ page }) => {
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter'); // Channel 3 on screen.
  await expect(page.getByTestId('banner-number')).toHaveText('003');
  await page.keyboard.press('Enter');
  await expect(focusedRow(page)).toContainText('003');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(notice(page)).toHaveText('Canal oculto · Recupéralo en Ajustes');
  const hiddenName = await tuned(page).innerText();
  await page.keyboard.press('Escape');

  await expect(selector(page)).toHaveCount(0);
  await expect(tuned(page)).toHaveText(hiddenName);
  await expect(page.getByTestId('banner-number')).toHaveText('003');
  await expect(page.getByRole('region', { name: 'Canal actual' })).toContainText('En vivo');

  await page.keyboard.press('ArrowUp'); // Next: the one that took its place.
  await expect(page.getByTestId('banner-number')).toHaveText('004');
  await page.keyboard.press('ArrowDown'); // Previous: 002.
  await expect(page.getByTestId('banner-number')).toHaveText('002');
});

test('a Canal oculto stays hidden after reopening the app, kept apart for its Lista', async ({ page }) => {
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect.poll(() => storedValue(page, `hidden:${CHILE}`)).toHaveLength(1);

  await page.reload();
  await expect(tuned(page)).toBeVisible();
  // OK opens the Selector once the Lista is there.
  await expect(async () => {
    if ((await selector(page).count()) === 0) await page.keyboard.press('Enter');
    await expect(selector(page)).toBeVisible({ timeout: 500 });
  }).toPass();

  await expect(channels(page)).toContainText('003');
  await expect(channels(page)).not.toContainText('Radio ADN');
});

test('Back closes everything from the menu and leaves the video', async ({ page }) => {
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowRight');
  await expect(menu(page)).toBeVisible();

  await page.keyboard.press('Escape');

  await expect(selector(page)).toHaveCount(0);
  await expect(tuned(page)).toHaveText('24 horas');
});

test('Favoritos offers only Quitar de Favoritos', async ({ page }) => {
  await holdOk(page);
  await expect(notice(page)).toHaveText('★ Agregado a Favoritos');
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowUp');

  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');

  await expect(menu(page).getByRole('menuitem')).toHaveText(['Quitar de Favoritos', 'Formato de imagen: Original']);
});
