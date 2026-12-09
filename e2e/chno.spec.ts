import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { playStreams, serveLista, serveLogos } from './support';

// Números de canal con huecos (`tvg-chno`, docs/tickets/fase-5/02-numeracion-estable.md): Verteles Chile numera cada
// Canal de forma estable, así que quitar uno deja un hueco y su número queda reservado.
// La Lista de la fixture trae los números 1, 2, 7 y 20 (en desorden), un 7 repetido y un Canal sin número.
const chno = readFileSync('e2e/fixtures/chile-chno.m3u', 'utf8');
const tuned = (page: Page) => page.getByRole('region', { name: 'Canal actual' }).getByRole('heading', { level: 1 });
const banner = (page: Page) => page.getByTestId('banner-number');
const panel = (page: Page) => page.getByTestId('number-panel');
const selector = (page: Page) => page.getByRole('navigation', { name: 'Selector de canales' });
const focusedChannel = (page: Page) => selector(page).getByRole('listbox', { name: 'Canales' }).locator('[aria-selected="true"]');

test.beforeEach(async ({ page }) => {
  await serveLista(page, 0, chno);
  await serveLogos(page);
  // Playing: OK on "Canal no disponible" retries instead of opening the Selector.
  await playStreams(page);
  await page.goto('/');
  await expect(tuned(page)).toHaveText('Canal Uno');
  await expect(banner(page)).toHaveText('001');
  await expect(page.getByRole('region', { name: 'Canal actual' })).toContainText('En vivo', { timeout: 15_000 });
});

test('typing the number of a Channel tunes it, whatever gaps the Lista has', async ({ page }) => {
  await page.keyboard.press('2');
  await page.keyboard.press('0');
  await page.keyboard.press('Enter');

  await expect(tuned(page)).toHaveText('Canal Veinte');
  await expect(banner(page)).toHaveText('020');
});

test('a Channel that repeated a number, or had none, goes after the highest one', async ({ page }) => {
  await page.keyboard.press('2');
  await page.keyboard.press('1');
  await page.keyboard.press('Enter');
  await expect(tuned(page)).toHaveText('Canal Repetido');
  await expect(banner(page)).toHaveText('021');

  await page.keyboard.press('2');
  await page.keyboard.press('2');
  await page.keyboard.press('Enter');
  await expect(tuned(page)).toHaveText('Canal Sin Numero');
  await expect(banner(page)).toHaveText('022');
});

test('a number that falls in a gap says "No existe el canal" and stays on the Channel', async ({ page }) => {
  await page.keyboard.press('5');
  await page.keyboard.press('Enter');

  await expect(panel(page)).toHaveText(/no existe el canal 5/i);
  await expect(panel(page)).toHaveCSS('opacity', '1');
  await expect(tuned(page)).toHaveText('Canal Uno');
  await expect(banner(page)).toHaveText('001');
});

test('Zapping goes Channel by Channel in number order, skipping the gaps, and wraps around', async ({ page }) => {
  for (const [name, number] of [['Canal Dos', '002'], ['Canal Siete', '007'], ['Canal Veinte', '020'], ['Canal Repetido', '021'], ['Canal Sin Numero', '022'], ['Canal Uno', '001']]) {
    await page.keyboard.press('PageUp');
    await expect(tuned(page)).toHaveText(name!);
    await expect(banner(page)).toHaveText(number!);
  }

  await page.keyboard.press('PageDown');
  await expect(banner(page)).toHaveText('022');
});

test('the Selector walks the rows of a Lista with gaps and tunes the one it is on', async ({ page }) => {
  await page.keyboard.press('Enter');
  await expect(selector(page)).toBeVisible();
  await expect(focusedChannel(page)).toContainText('Canal Uno');

  await page.keyboard.press('ArrowDown');
  await expect(focusedChannel(page)).toContainText('Canal Dos');
  await page.keyboard.press('ArrowDown');
  await expect(focusedChannel(page)).toContainText('Canal Siete');
  await expect(focusedChannel(page)).toContainText('007');
  await page.keyboard.press('Enter');

  await expect(tuned(page)).toHaveText('Canal Siete');
  await expect(banner(page)).toHaveText('007');
  await expect(selector(page)).toHaveCount(0);
});
