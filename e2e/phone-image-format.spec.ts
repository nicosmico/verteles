import { expect, test, type Page } from '@playwright/test';
import { pictureFormat as look, playStreams, serveLista, serveLogos, storedValue } from './support';

// Formato de imagen on a phone (docs/specs/formato-de-imagen.md); runs in WebKit too, where Safari draws the video.
const CHILE = 'https://raw.githubusercontent.com/Alplox/json-teles/refs/heads/main/channels.m3u';
const tuned = (page: Page) => page.getByRole('region', { name: 'Canal actual' }).getByRole('heading', { level: 1 });
const notice = (page: Page) => page.getByTestId('favorite-pill');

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
