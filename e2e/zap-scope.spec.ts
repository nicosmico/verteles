import { expect, test, type Page } from '@playwright/test';
import { listaLoaded, playStreams, serveLista, serveLogos, storedValue, watchListaLoads } from './support';

// Alcance del Zapping (docs/tickets/fase-2/09-zapping-dentro-del-grupo.md).
// Noticias in the fixture: 001 24 Horas, 023 CHV Noticias, 026 CNN Chile, 050 Meganoticias, 076 T13.
const tuned = (page: Page) => page.getByRole('region', { name: 'Canal actual' }).getByRole('heading', { level: 1 });
const number = (page: Page) => page.getByTestId('banner-number');

/** Opens the Selector, goes to the Noticias Grupo (just below Todos) and tunes its second Channel. */
async function pickFromNoticias(page: Page) {
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(tuned(page)).toHaveText(/^chv noticias$/i);
  await expect(number(page)).toHaveText('023');
}

test.beforeEach(async ({ page }) => {
  await serveLista(page);
  await serveLogos(page);
  await playStreams(page);
  await page.goto('/');
  await expect(tuned(page)).toHaveText(/^24 horas$/i);
  await expect(page.getByRole('region', { name: 'Canal actual' })).toContainText('En vivo', { timeout: 15_000 });
});

test('a Channel picked from Noticias zaps only within Noticias, wrapping, with the Lista number', async ({ page }) => {
  await pickFromNoticias(page);

  await page.keyboard.press('PageUp');
  await expect(tuned(page)).toHaveText(/^cnn chile$/i);
  await expect(number(page)).toHaveText('026');
  await page.keyboard.press('PageUp');
  await expect(tuned(page)).toHaveText(/^meganoticias$/i);
  await page.keyboard.press('PageUp');
  await expect(tuned(page)).toHaveText(/^t13 - teletrece$/i);
  await page.keyboard.press('PageUp');
  await expect(tuned(page)).toHaveText(/^24 horas$/i);
  await expect(number(page)).toHaveText('001');
  await page.keyboard.press('PageDown');
  await expect(tuned(page)).toHaveText(/^t13 - teletrece$/i);
  await expect(number(page)).toHaveText('076');
});

test('a Channel picked from Todos zaps through the whole Lista', async ({ page }) => {
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  const second = await tuned(page).innerText();
  await page.keyboard.press('PageUp');

  await expect(number(page)).toHaveText('003');
  expect(second.toLowerCase()).not.toBe('24 horas');
});

test('the scope is remembered when the app reopens', async ({ page }) => {
  await pickFromNoticias(page);
  await expect.poll(() => storedValue(page, 'activeList')).toEqual({ list: 'chile', group: 'news' });

  // The tuned Channel shows before the Lista is in, and Zapping does nothing until it is: wait for it.
  await watchListaLoads(page);
  await page.reload();
  await listaLoaded(page);
  await expect(tuned(page)).toHaveText(/^chv noticias$/i);
  await page.keyboard.press('PageUp');
  await expect(tuned(page)).toHaveText(/^cnn chile$/i);
  await expect(number(page)).toHaveText('026');
});

test('typing a number jumps in the whole Lista and Zapping goes back to Todos', async ({ page }) => {
  await pickFromNoticias(page);

  await page.keyboard.press('1');
  await page.keyboard.press('2');
  await expect(number(page)).toHaveText('012');
  await expect.poll(() => storedValue(page, 'activeList')).toEqual({ list: 'chile', group: null });
  await page.keyboard.press('PageUp');

  await expect(number(page)).toHaveText('013');
});
