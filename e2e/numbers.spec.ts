import { expect, test, type Page } from '@playwright/test';
import { failStreams, serveLista, serveLogos } from './support';

// Números del control (docs/tickets/fase-2/04-numeros-del-control.md).
const tuned = (page: Page) => page.getByRole('region', { name: 'Canal actual' }).getByRole('heading', { level: 1 });
const panel = (page: Page) => page.getByTestId('number-panel');

test.beforeEach(async ({ page }) => {
  await serveLista(page);
  await serveLogos(page);
  await failStreams(page);
  await page.goto('/');
  await expect(tuned(page)).toHaveText('1 24 horas');
});

test('typing 1 and 2 shows CANAL 12_ and jumps to Channel 12 after a pause', async ({ page }) => {
  await page.keyboard.press('1');
  await page.keyboard.press('2');
  await expect(panel(page)).toHaveText('Canal 12_');
  await expect(tuned(page)).toHaveText('1 24 horas');

  await expect(tuned(page)).toHaveText(/^12 /);
  await expect(panel(page)).toHaveCSS('opacity', '0');
});

test('a Número that does not exist shows a notice for 2 seconds and stays on the Channel', async ({ page }) => {
  await page.keyboard.press('9');
  await page.keyboard.press('9');
  await page.keyboard.press('9');

  await expect(panel(page)).toHaveText(/no existe el canal 999/i);
  await expect(panel(page)).toHaveCSS('opacity', '1');
  await expect(tuned(page)).toHaveText('1 24 horas');
  await expect(panel(page)).toHaveCSS('opacity', '0', { timeout: 4000 });
  await expect(tuned(page)).toHaveText('1 24 horas');
});

test('OK confirms a typed Número at once instead of opening the Selector', async ({ page }) => {
  await page.keyboard.press('5');
  await page.keyboard.press('Enter');

  await expect(tuned(page)).toHaveText(/^5 /);
  await expect(page.getByRole('navigation', { name: 'Selector de canales' })).toHaveCount(0);
});

test('the third digit jumps without waiting', async ({ page }) => {
  await page.keyboard.press('1');
  await page.keyboard.press('0');
  await page.keyboard.press('6');

  await expect(tuned(page)).toHaveText(/^106 /);
});

test('number keys are ignored while the Selector is open', async ({ page }) => {
  await page.keyboard.press('Enter');
  await page.keyboard.press('5');

  await expect(panel(page)).toHaveCSS('opacity', '0');
  await expect(tuned(page)).toHaveText('1 24 horas');
});
