import { expect, test, type Page } from '@playwright/test';
import { playStreams, serveLista, serveLogos, storedValue } from './support';

// Ajustes (docs/tickets/fase-3/06-ajustes.md): Canales ocultos, Actualizar listas ahora y Acerca de.
const selector = (page: Page) => page.getByRole('navigation', { name: 'Selector de canales' });
const channels = (page: Page) => selector(page).getByRole('listbox', { name: 'Canales' });
const settings = (page: Page) => page.getByRole('navigation', { name: 'Ajustes' });
const tuned = (page: Page) => page.getByRole('region', { name: 'Canal actual' }).getByRole('heading', { level: 1 });
const hiddenRows = (page: Page) => settings(page).getByRole('listbox', { name: 'Canales ocultos' }).getByRole('option');

/** Hides the focused Channel of the Selector (▶ → Ocultar canal). */
async function hideFocused(page: Page) {
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
}

/** In the Selector: ◀ to the Grupos, down to Ajustes (the last entry), OK. */
async function openSettings(page: Page) {
  await page.keyboard.press('ArrowLeft');
  for (let i = 0; i < 60; i++) await page.keyboard.press("ArrowDown");
  await page.keyboard.press('Enter');
  await expect(settings(page)).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await serveLista(page);
  await serveLogos(page);
  await playStreams(page);
  await page.goto('/');
  await expect(tuned(page)).toHaveText('24 horas');
  await expect(page.getByRole('region', { name: 'Canal actual' })).toContainText('En vivo', { timeout: 15_000 });
});

test('Ajustes → Canales ocultos → Mostrar brings a Channel back to the Selector with its own number', async ({ page }) => {
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowDown');
  await hideFocused(page); // 002 Radio ADN
  await hideFocused(page); // 003 goes too (the focus row held it)
  await expect(channels(page)).not.toContainText('Radio ADN');
  await openSettings(page);

  await expect(settings(page).getByRole('option')).toHaveCount(3);
  await expect(settings(page).getByRole('option').first()).toContainText('2');
  await page.keyboard.press('Enter');
  await expect(hiddenRows(page)).toHaveCount(2);
  await expect(hiddenRows(page).first()).toContainText('002');
  await expect(hiddenRows(page).first()).toContainText('Radio ADN');
  await expect(settings(page).locator('footer')).toContainText('Mostrar');
  await expect(settings(page).locator('footer')).toContainText('Cerrar todo');

  await page.keyboard.press('Enter'); // Mostrar Radio ADN
  await expect(hiddenRows(page)).toHaveCount(1);
  expect(await storedValue(page, 'hidden:https://raw.githubusercontent.com/Alplox/json-teles/refs/heads/main/channels.m3u')).toHaveLength(1);

  await page.keyboard.press('ArrowLeft'); // Ajustes
  await expect(settings(page).getByRole('option').first()).toContainText('1');
  await page.keyboard.press('ArrowLeft'); // Selector
  await expect(settings(page)).toHaveCount(0);
  await expect(selector(page)).toBeVisible();
  for (let i = 0; i < 60; i++) await page.keyboard.press('ArrowUp'); // Favoritos
  await page.keyboard.press('ArrowDown'); // Todos
  await page.keyboard.press('ArrowRight'); // Canales
  await expect(channels(page).locator('[role="option"]').nth(1)).toContainText('002');
  await expect(channels(page).locator('[role="option"]').nth(1)).toContainText('Radio ADN');
});

test('without hidden Channels, the view says so', async ({ page }) => {
  await page.keyboard.press('Enter');
  await openSettings(page);
  await page.keyboard.press('Enter');
  await expect(settings(page)).toContainText('No tienes canales ocultos');
  await expect(hiddenRows(page)).toHaveCount(0);
  // Nothing to browse or show: the footer keeps only ◀ and Back.
  await expect(settings(page).locator('footer')).not.toContainText('Mostrar');
  await expect(settings(page).locator('footer')).not.toContainText('Recorrer');
});

test('the notice pill of hiding a Channel is gone when Ajustes opens', async ({ page }) => {
  await page.keyboard.press('Enter');
  await hideFocused(page);
  await expect(page.getByTestId('favorite-pill')).toContainText('Canal oculto');
  await openSettings(page);
  await expect(page.getByTestId('favorite-pill')).toHaveText('');
});

test('◀ steps back one level at a time and Back closes everything, leaving the video', async ({ page }) => {
  await page.keyboard.press('Enter');
  await openSettings(page);
  await page.keyboard.press('Enter');
  await expect(settings(page)).toContainText('No tienes canales ocultos');
  await page.keyboard.press('ArrowLeft');
  await expect(settings(page).getByRole('option').first()).toBeVisible();
  await page.keyboard.press('ArrowLeft');
  await expect(settings(page)).toHaveCount(0);
  await expect(selector(page)).toBeVisible();

  await openSettings(page);
  await page.keyboard.press('Enter');
  await page.keyboard.press('Escape');
  await expect(settings(page)).toHaveCount(0);
  await expect(selector(page)).toHaveCount(0);
  await expect(tuned(page)).toHaveText('24 horas');
});

test('Actualizar listas ahora shows the result of each Lista and keeps the keys free', async ({ page }) => {
  await page.keyboard.press('Enter');
  await openSettings(page);
  await page.keyboard.press('ArrowDown');
  await expect(settings(page).getByRole('option').nth(1)).toContainText('Descarga de nuevo tu lista');
  await page.keyboard.press('Enter');

  const results = settings(page).getByRole('status');
  await expect(results).toContainText('Chile');
  await expect(results).toContainText('Ya está al día');
  // Not blocked: ◀ goes back to the Selector at once.
  await page.keyboard.press('ArrowLeft');
  await expect(selector(page)).toBeVisible();
});

test('Acerca de gives the app, its version and the responsibility line', async ({ page }) => {
  await page.keyboard.press('Enter');
  await openSettings(page);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(settings(page)).toContainText('Verteles');
  await expect(settings(page)).toContainText('Verteles es un reproductor de IPTV; cada persona es responsable de las Listas que carga.');
  await expect(settings(page).locator('footer')).toContainText('Cerrar todo');
});
