import { expect, test, type Page } from '@playwright/test';
import { failStreams, playStreams, serveLista, serveLogos, storedValue } from './support';

// Formato de imagen per Channel (docs/specs/formato-de-imagen.md): Original, Estirar, Zoom.
const CHILE = 'https://raw.githubusercontent.com/Alplox/json-teles/refs/heads/main/channels.m3u';
const selector = (page: Page) => page.getByRole('navigation', { name: 'Selector de canales' });
const channels = (page: Page) => selector(page).getByRole('listbox', { name: 'Canales' });
const focusedRow = (page: Page) => channels(page).locator('[aria-selected="true"]');
const menu = (page: Page) => selector(page).getByRole('menu', { name: 'Opciones del canal' });
const tuned = (page: Page) => page.getByRole('region', { name: 'Canal actual' }).getByRole('heading', { level: 1 });
const notice = (page: Page) => page.getByTestId('favorite-pill');
const fit = (page: Page) => page.locator('video').evaluate((video) => getComputedStyle(video).objectFit);

test.describe('with the keyboard standing in for the remote', () => {
  test.beforeEach(async ({ page }) => {
    await serveLista(page);
    await serveLogos(page);
    await playStreams(page);
    await page.goto('/');
    await expect(tuned(page)).toHaveText('24 horas');
    await expect(page.getByRole('region', { name: 'Canal actual' })).toContainText('En vivo', { timeout: 15_000 });
  });

  test('Opciones del canal shows the format, and OK cycles it in place: the video follows at once', async ({ page }) => {
    expect(await fit(page)).toBe('contain');
    await page.keyboard.press('Enter');
    await page.keyboard.press('ArrowRight');
    await expect(menu(page).getByRole('menuitem')).toHaveText(['Agregar a Favoritos', 'Ocultar canal', 'Formato de imagen: Original']);

    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(menu(page).getByRole('menuitem', { name: /Formato/ })).toHaveText('Formato de imagen: Estirar');
    await expect(menu(page).getByRole('menuitem', { name: /Formato/ })).toHaveAttribute('aria-current', 'true');
    await expect.poll(() => fit(page)).toBe('fill');
    await expect(notice(page)).toHaveText('Formato: Estirar');

    await page.keyboard.press('Enter');
    await expect(menu(page).getByRole('menuitem', { name: /Formato/ })).toHaveText('Formato de imagen: Zoom');
    await expect.poll(() => fit(page)).toBe('cover');

    await page.keyboard.press('Enter');
    await expect(menu(page).getByRole('menuitem', { name: /Formato/ })).toHaveText('Formato de imagen: Original');
    await expect.poll(() => fit(page)).toBe('contain');
  });

  test('it is remembered per Channel: after a reload, and another Channel stays Original', async ({ page }) => {
    await page.keyboard.press('F2');
    await expect(notice(page)).toHaveText('Formato: Estirar');
    await expect.poll(() => storedValue(page, `format:${CHILE}`)).toBeTruthy();

    await page.reload();
    await expect(tuned(page)).toHaveText('24 horas');
    await expect.poll(() => fit(page)).toBe('fill');

    await page.keyboard.press('ArrowUp');
    await expect(tuned(page)).not.toHaveText('24 horas');
    await expect.poll(() => fit(page)).toBe('contain');
    await page.keyboard.press('ArrowDown');
    await expect(tuned(page)).toHaveText('24 horas');
    await expect.poll(() => fit(page)).toBe('fill');
  });

  test('the green key (F2) cycles the format of the Channel on screen with a short pill', async ({ page }) => {
    await page.keyboard.press('F2');
    await expect(notice(page)).toHaveText('Formato: Estirar');
    await expect.poll(() => fit(page)).toBe('fill');
    await page.keyboard.press('F2');
    await expect(notice(page)).toHaveText('Formato: Zoom');
    await expect.poll(() => fit(page)).toBe('cover');
    await page.keyboard.press('F2');
    await expect(notice(page)).toHaveText('Formato: Original');
    await expect.poll(() => fit(page)).toBe('contain');
    // Back at Original nothing stays saved.
    await expect.poll(() => storedValue(page, `format:${CHILE}`)).toBeUndefined();
  });

  test('the options of another Channel change only that Channel, not the one on screen', async ({ page }) => {
    await page.keyboard.press('Enter');
    await page.keyboard.press('ArrowDown');
    await expect(focusedRow(page)).toContainText('Radio ADN');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(menu(page).getByRole('menuitem', { name: /Formato/ })).toHaveText('Formato de imagen: Estirar');
    expect(await fit(page)).toBe('contain');

    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('Enter');
    await expect(tuned(page)).toHaveText('Radio ADN');
    await expect.poll(() => fit(page)).toBe('fill');
  });
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('the options sheet cycles the format and keeps the sheet open, showing the new value', async ({ page }) => {
    await serveLista(page);
    await serveLogos(page);
    await failStreams(page);
    await page.goto('/');
    await expect(tuned(page)).toHaveText('24 horas');

    // A finger held on the row, as touch events (they exist in WebKit too, unlike the DevTools touch the Chromium tests use).
    const row = page.getByRole('listbox', { name: 'Lista de canales' }).getByRole('option').filter({ hasText: '24 horas' }).getByText('24 horas');
    await row.dispatchEvent('pointerdown', { pointerType: 'touch', bubbles: true });
    await page.waitForTimeout(800);
    await row.dispatchEvent('pointerup', { pointerType: 'touch', bubbles: true });
    const sheet = page.getByRole('dialog');
    await expect(sheet.getByRole('button')).toHaveText(['Agregar a Favoritos', 'Ocultar canal', 'Formato de imagen: Original']);

    await sheet.getByRole('button', { name: /Formato de imagen/ }).tap();
    await expect(sheet.getByRole('button', { name: /Formato de imagen/ })).toHaveText('Formato de imagen: Estirar');
    await expect.poll(() => fit(page)).toBe('fill');
    await expect(notice(page)).toHaveText('Formato: Estirar');
    await expect.poll(() => storedValue(page, `format:${CHILE}`)).toBeTruthy();

    await sheet.getByRole('button', { name: /Formato de imagen/ }).tap();
    await expect(sheet.getByRole('button', { name: /Formato de imagen/ })).toHaveText('Formato de imagen: Zoom');
    await expect.poll(() => fit(page)).toBe('cover');
  });
});
