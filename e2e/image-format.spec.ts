import { expect, test, type Page } from '@playwright/test';
import { playStreams, serveLista, serveLogos, storedValue } from './support';

// Formato de imagen per Channel (docs/specs/formato-de-imagen.md): Original, Estirar, Zoom.
const CHILE = 'https://raw.githubusercontent.com/Alplox/json-teles/refs/heads/main/channels.m3u';
const selector = (page: Page) => page.getByRole('navigation', { name: 'Selector de canales' });
const channels = (page: Page) => selector(page).getByRole('listbox', { name: 'Canales' });
const focusedRow = (page: Page) => channels(page).locator('[aria-selected="true"]');
const menu = (page: Page) => selector(page).getByRole('menu', { name: 'Opciones del canal' });
const tuned = (page: Page) => page.getByRole('region', { name: 'Canal actual' }).getByRole('heading', { level: 1 });
const notice = (page: Page) => page.getByTestId('favorite-pill');
/**
 * What the viewer sees, read from a screenshot of the picture (a 4:3 stream with a red band on top, green in the
 * middle): bars at the side mean Original; no bars and the red band in view mean Estirar; no bars and the red band
 * cropped mean Zoom. Pixels, not styles: a browser may accept a style and still draw the video unchanged.
 */
async function look(page: Page) {
  const shot = (await page.getByTestId('video').screenshot()).toString('base64');
  return page.evaluate(async (png) => {
    const image = new Image();
    image.src = `data:image/png;base64,${png}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d')!;
    context.drawImage(image, 0, 0);
    const at = (x: number, y: number) => {
      const [r = 0, g = 0, b = 0] = context.getImageData(Math.round(x * (image.width - 1)), Math.round(y * (image.height - 1)), 1, 1).data;
      if (r < 40 && g < 40 && b < 40) return 'black';
      return r > g && r > b ? 'red' : g > r && g > b ? 'green' : 'other';
    };
    const side = at(0.99, 0.5);
    const top = at(0.85, 0.01);
    if (side === 'black') return 'original';
    if (side === 'green') return top === 'red' ? 'stretch' : top === 'green' ? 'zoom' : `top ${top}`;
    return `side ${side}`;
  }, shot);
}

test.describe('with the keyboard standing in for the remote', () => {
  test.beforeEach(async ({ page }) => {
    await serveLista(page);
    await serveLogos(page);
    await playStreams(page, 'stream-4x3');
    await page.goto('/');
    await expect(tuned(page)).toHaveText('24 horas');
    await expect(page.getByRole('region', { name: 'Canal actual' })).toContainText('En vivo', { timeout: 15_000 });
  });

  test('Opciones del canal shows the format, and OK cycles it in place: the video follows at once', async ({ page }) => {
    await expect.poll(() => look(page)).toBe('original');
    await page.keyboard.press('Enter');
    await page.keyboard.press('ArrowRight');
    await expect(menu(page).getByRole('menuitem')).toHaveText(['Agregar a Favoritos', 'Ocultar canal', 'Formato de imagen: Original']);

    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(menu(page).getByRole('menuitem', { name: /Formato/ })).toHaveText('Formato de imagen: Estirar');
    await expect(menu(page).getByRole('menuitem', { name: /Formato/ })).toHaveAttribute('aria-current', 'true');
    await expect.poll(() => look(page)).toBe('stretch');
    await expect(notice(page)).toHaveText('Formato: Estirar');

    await page.keyboard.press('Enter');
    await expect(menu(page).getByRole('menuitem', { name: /Formato/ })).toHaveText('Formato de imagen: Zoom');
    await expect.poll(() => look(page)).toBe('zoom');

    await page.keyboard.press('Enter');
    await expect(menu(page).getByRole('menuitem', { name: /Formato/ })).toHaveText('Formato de imagen: Original');
    await expect.poll(() => look(page)).toBe('original');
  });

  test('it is remembered per Channel: after a reload, and another Channel stays Original', async ({ page }) => {
    await page.keyboard.press('F2');
    await expect(notice(page)).toHaveText('Formato: Estirar');
    await expect.poll(() => storedValue(page, `format:${CHILE}`)).toBeTruthy();

    await page.reload();
    await expect(tuned(page)).toHaveText('24 horas');
    await expect.poll(() => look(page)).toBe('stretch');

    await page.keyboard.press('ArrowUp');
    await expect(tuned(page)).not.toHaveText('24 horas');
    await expect.poll(() => look(page)).toBe('original');
    await page.keyboard.press('ArrowDown');
    await expect(tuned(page)).toHaveText('24 horas');
    await expect.poll(() => look(page)).toBe('stretch');
  });

  test('the green key (F2) cycles the format of the Channel on screen with a short pill', async ({ page }) => {
    await page.keyboard.press('F2');
    await expect(notice(page)).toHaveText('Formato: Estirar');
    await expect.poll(() => look(page)).toBe('stretch');
    await page.keyboard.press('F2');
    await expect(notice(page)).toHaveText('Formato: Zoom');
    await expect.poll(() => look(page)).toBe('zoom');
    await page.keyboard.press('F2');
    await expect(notice(page)).toHaveText('Formato: Original');
    await expect.poll(() => look(page)).toBe('original');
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
    await expect.poll(() => look(page)).toBe('original');

    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('Enter');
    await expect(tuned(page)).toHaveText('Radio ADN');
    await expect.poll(() => look(page)).toBe('stretch');
  });
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('the options sheet cycles the format and keeps the sheet open, showing the new value', async ({ page }) => {
    await serveLista(page);
    await serveLogos(page);
    await playStreams(page, 'stream-4x3');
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
    await expect.poll(() => look(page)).toBe('stretch');
    await expect(notice(page)).toHaveText('Formato: Estirar');
    await expect.poll(() => storedValue(page, `format:${CHILE}`)).toBeTruthy();

    await sheet.getByRole('button', { name: /Formato de imagen/ }).tap();
    await expect(sheet.getByRole('button', { name: /Formato de imagen/ })).toHaveText('Formato de imagen: Zoom');
    await expect.poll(() => look(page)).toBe('zoom');
  });
});
