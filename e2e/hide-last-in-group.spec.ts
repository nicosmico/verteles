import { expect, test, type Page } from '@playwright/test';
import { LISTA, playStreams, serveLogos, storedValue } from './support';

// Hiding the last visible Channel of the Grupo being zapped (docs/tickets/fase-3/05-opciones-del-canal-y-ocultar.md).
const lista = [
  '#EXTM3U',
  '#EXTINF:-1 tvg-name="Alfa" group-title="news", Alfa [CL]',
  'https://example.test/live/alfa.m3u8',
  '#EXTINF:-1 tvg-name="Beta" group-title="general", Beta [CL]',
  'https://example.test/live/beta.m3u8',
  '#EXTINF:-1 tvg-name="Gamma" group-title="general", Gamma [CL]',
  'https://example.test/live/gamma.m3u8',
].join('\n');
const selector = (page: Page) => page.getByRole('navigation', { name: 'Selector de canales' });
const tuned = (page: Page) => page.getByRole('region', { name: 'Canal actual' }).getByRole('heading', { level: 1 });
const notice = (page: Page) => page.getByTestId('favorite-pill');
const menu = (page: Page) => selector(page).getByRole('menu', { name: 'Opciones del canal' });

test.beforeEach(async ({ page }) => {
  await page.route(LISTA, (route) => route.fulfill({ body: lista, headers: { 'access-control-allow-origin': '*' } }));
  await serveLogos(page);
  await playStreams(page);
  await page.goto('/');
  await expect(tuned(page)).toHaveText('Alfa');
  await expect(page.getByRole('region', { name: 'Canal actual' })).toContainText('En vivo', { timeout: 15_000 });
});

/** Opens the Selector on the Noticias Grupo (Alfa alone) and hides its only Channel from the menu. */
async function hideAlfaFromItsGroup(page: Page) {
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter'); // Tunes Alfa: Zapping is now within Noticias.
  await expect.poll(() => storedValue(page, 'activeList')).toEqual({ list: 'chile', group: 'news' });
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
}

test('hiding the last Channel of the Grupo being zapped puts Zapping back on the whole Lista', async ({ page }) => {
  await hideAlfaFromItsGroup(page);

  await expect.poll(() => storedValue(page, 'activeList')).toEqual({ list: 'chile', group: null });
  await page.keyboard.press('Escape');
  await page.keyboard.press('PageUp');
  await expect(tuned(page)).toHaveText('Beta');
});

test('with every Channel hidden the Selector explains it', async ({ page }) => {
  await page.keyboard.press('Enter');
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
  }

  await expect(selector(page)).toContainText('Todos los canales de esta lista están ocultos. Recupéralos en Ajustes.');
});

test('holding OK while the options menu is open does not mark a Favorito', async ({ page }) => {
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowRight');
  await expect(menu(page)).toBeVisible();

  await page.keyboard.down('Enter');
  await page.waitForTimeout(1000);
  await page.keyboard.up('Enter');

  expect(await notice(page).textContent()).not.toContain('Agregado');
});
