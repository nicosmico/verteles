import { expect, test, type Page } from '@playwright/test';
import { playStreams, serveLista, serveLogos, storedLastChannel, storedValue } from './support';

// Favoritos and the Lista activa (docs/tickets/fase-2/03-favoritos.md).
const selector = (page: Page) => page.getByRole('navigation', { name: 'Selector de canales' });
const channels = (page: Page) => selector(page).getByRole('listbox', { name: 'Canales' });
const focusedGroup = (page: Page) => selector(page).getByRole('listbox', { name: 'Grupos' }).locator('[aria-selected="true"]');
const tuned = (page: Page) => page.getByRole('region', { name: 'Canal actual' }).getByRole('heading', { level: 1 });
const notice = (page: Page) => page.getByTestId('favorite-pill');

/** Mantener OK: Enter held past the hold time. */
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

test.beforeEach(async ({ page }) => {
  await serveLista(page);
  await serveLogos(page);
  // Playing: OK on "Canal no disponible" retries instead of opening the Selector.
  await playStreams(page);
  await page.goto('/');
  await expect(tuned(page)).toHaveText('24 horas');
  await expect(page.getByTestId('banner-number')).toHaveText('001');
  await expect(page.getByRole('region', { name: 'Canal actual' })).toContainText('En vivo', { timeout: 15_000 });
});

test('holding OK while watching marks the Channel as Favorito without opening the Selector', async ({ page }) => {
  await holdOk(page);

  await expect(notice(page)).toHaveText('★ Agregado a Favoritos');
  await expect(selector(page)).toHaveCount(0);

  await openFavoritos(page);
  await expect(channels(page)).toContainText('24 horas');
});

test('holding OK again unmarks it', async ({ page }) => {
  await holdOk(page);
  await expect(notice(page)).toHaveText('★ Agregado a Favoritos');
  await holdOk(page);

  await expect(notice(page)).toHaveText('Quitado de Favoritos');
  await openFavoritos(page);
  await expect(selector(page)).toContainText('Pulsa ▶ sobre un canal y elige Agregar a Favoritos.');
});

test('holding OK in the Selector marks the focused Channel, and Favoritos shows it at once', async ({ page }) => {
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowDown');

  await holdOk(page);

  await expect(notice(page)).toHaveText('★ Agregado a Favoritos');
  await expect(selector(page)).toBeVisible();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowUp');
  await expect(channels(page)).toContainText('Radio ADN');
  await expect(channels(page)).not.toContainText('24 horas');
});

test('tuning from Favoritos makes Zapping walk the Favoritos, and the app remembers it', async ({ page }) => {
  await holdOk(page); // Channel 1.
  await page.keyboard.press('PageUp');
  await page.keyboard.press('PageUp');
  await expect(page.getByTestId('banner-number')).toHaveText('003');
  await holdOk(page); // Channel 3.

  await openFavoritos(page);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(tuned(page)).toHaveText('AGRICULTURA TV');
  await expect(page.getByTestId('banner-number')).toHaveText('02');

  await page.keyboard.press('PageUp');
  await expect(tuned(page)).toHaveText('24 horas');
  await expect(page.getByTestId('banner-number')).toHaveText('01');
  await expect.poll(() => storedValue(page, 'activeList')).toEqual({ list: 'favorites' });
  await expect.poll(() => storedLastChannel(page)).toMatchObject({ key: '24 horas [cl]' });

  await page.reload();
  await expect(tuned(page)).toHaveText('24 horas');
  await expect(page.getByTestId('banner-number')).toHaveText('01');
  await page.keyboard.press('PageDown');
  await expect(tuned(page)).toHaveText('AGRICULTURA TV');
  await expect(page.getByTestId('banner-number')).toHaveText('02');
});

test('tuning from Todos brings Zapping back to the whole Lista', async ({ page }) => {
  await holdOk(page);
  await openFavoritos(page);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(tuned(page)).toHaveText('24 horas');
  await expect(page.getByTestId('banner-number')).toHaveText('01');

  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowDown'); // Todos.
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(tuned(page)).toHaveText('24 horas');
  await expect(page.getByTestId('banner-number')).toHaveText('001');

  await page.keyboard.press('PageUp');
  await expect(tuned(page)).toHaveText('Radio ADN');
  await expect(page.getByTestId('banner-number')).toHaveText('002');
});
