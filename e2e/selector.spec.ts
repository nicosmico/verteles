import { expect, test, type Page } from '@playwright/test';
import { playStreams, serveLista, serveLogos } from './support';

// Selector de canales on the TV (docs/tickets/fase-2/02-selector-en-el-tv.md).
const selector = (page: Page) => page.getByRole('navigation', { name: 'Selector de canales' });
const channels = (page: Page) => selector(page).getByRole('listbox', { name: 'Canales' });
const groups = (page: Page) => selector(page).getByRole('listbox', { name: 'Grupos' });
const focusedChannel = (page: Page) => channels(page).locator('[aria-selected="true"]');
const focusedGroup = (page: Page) => groups(page).locator('[aria-selected="true"]');
const tuned = (page: Page) => page.getByRole('region', { name: 'Canal actual' }).getByRole('heading', { level: 1 });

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

test('OK opens the Selector on the current Channel; Down and OK tune the next one and close it', async ({ page }) => {
  await page.keyboard.press('PageUp');
  await page.keyboard.press('PageUp');
  await expect(page.getByTestId('banner-number')).toHaveText('003');

  await page.keyboard.press('Enter');
  await expect(selector(page)).toBeVisible();
  await expect(focusedChannel(page)).toContainText('AGRICULTURA TV');
  await expect(focusedChannel(page)).toContainText('Viendo');

  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');

  await expect(page.getByTestId('banner-number')).toHaveText('004');
  await expect(selector(page)).toHaveCount(0);
});

test('Back closes the Selector without changing the Channel', async ({ page }) => {
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');

  await page.keyboard.press('Escape');

  await expect(selector(page)).toHaveCount(0);
  await expect(tuned(page)).toHaveText('24 horas');
  await expect(page.getByTestId('banner-number')).toHaveText('001');
  // Back closed the Selector: it did not ask to exit.
  await expect(page.getByRole('status')).toHaveText('');
});

test('the Grupos column filters the Channels; Zapping still walks the whole Lista', async ({ page }) => {
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowLeft');
  await expect(focusedGroup(page)).toHaveText('Todos');

  await page.keyboard.press('ArrowDown');
  await expect(focusedGroup(page)).toHaveText('Noticias');
  await page.keyboard.press('ArrowDown');
  await expect(focusedGroup(page)).toHaveText('Música');
  await expect(channels(page)).toContainText('Radio ADN');
  await expect(channels(page)).not.toContainText('24 horas');

  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(tuned(page)).toHaveText('Radio ADN');
  await expect(page.getByTestId('banner-number')).toHaveText('002');

  await page.keyboard.press('PageUp');
  await expect(page.getByTestId('banner-number')).toHaveText('003');
});

test.describe('on the TV (Tizen user agent)', () => {
  test.use({ userAgent: 'Mozilla/5.0 (SMART-TV; LINUX; Tizen 6.5) AppleWebKit/537.36 (KHTML, like Gecko) 85.0.4183.93/6.5 TV Safari/537.36' });
  const marked = (page: Page) => groups(page).locator('[data-active="true"]');

  test('only one entry of the Grupos column looks selected: the active-group marker shows only from the Channels column', async ({ page }) => {
    await page.keyboard.press('Enter');
    await expect(selector(page)).toBeVisible();
    // Focus in Channels: the Grupo they come from is marked.
    await expect(marked(page)).toHaveText('Todos');

    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowDown');
    await expect(focusedGroup(page)).toHaveText('Noticias');
    await expect(marked(page)).toHaveCount(0);

    // Past the last Grupo: Listas, then Ajustes. Never two entries lit.
    for (let i = 0; i < 14; i++) await page.keyboard.press('ArrowDown'); // clamped on Ajustes, the last entry
    await expect(focusedGroup(page)).toHaveText('Ajustes');
    await expect(marked(page)).toHaveCount(0);
    await page.keyboard.press('ArrowUp');
    await expect(focusedGroup(page)).toHaveText('Listas');
    await expect(marked(page)).toHaveCount(0);
  });
});

test('holding Down walks the list while only a few rows are in the DOM', async ({ page }) => {
  await page.keyboard.press('Enter');
  for (let i = 0; i < 40; i++) await page.keyboard.press('ArrowDown');

  await expect(focusedChannel(page)).toContainText('41');
  await expect(focusedChannel(page)).toBeInViewport({ ratio: 1 });
  expect(await channels(page).getByRole('option').count()).toBeLessThanOrEqual(20);
});

test('Diagnóstico shows the frame rate measured while the Selector was open', async ({ page }) => {
  await page.keyboard.press('Enter');
  for (let i = 0; i < 10; i++) await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(700);

  await page.keyboard.press('F4');

  await expect(page.getByRole('row', { name: /Selector/ })).toContainText(/\d+ FPS · peor cuadro \d+ ms/);
});
