import { expect, test, type Page } from '@playwright/test';
import { failStreams, serveLista, serveLogos } from './support';

// The Selector de canales with a mouse (docs/tickets/fase-2/05-selector-telefono-y-puntero.md).
const selector = (page: Page) => page.getByRole('navigation', { name: 'Selector de canales' });
const channels = (page: Page) => selector(page).getByRole('listbox', { name: 'Canales' });
const groups = (page: Page) => selector(page).getByRole('listbox', { name: 'Grupos' });
const row = (page: Page, name: string) => channels(page).getByRole('option').filter({ hasText: name });
const tuned = (page: Page) => page.getByRole('region', { name: 'Canal actual' }).getByRole('heading', { level: 1 });
const canales = (page: Page) => page.getByRole('button', { name: 'Canales' });

test.beforeEach(async ({ page }) => {
  await serveLista(page);
  await serveLogos(page);
  await failStreams(page);
  await page.goto('/');
  await expect(tuned(page)).toHaveText('24 horas');
  await expect(page.getByTestId('banner-number')).toHaveText('001');
});

/** Two moves: the first only arrives, the second is a movement. Over the video, beside the Selector. */
async function moveMouse(page: Page) {
  await page.mouse.move(1500, 300);
  await page.mouse.move(1520, 320);
}

async function openWithMouse(page: Page) {
  await moveMouse(page);
  await canales(page).click();
  await expect(selector(page)).toBeVisible();
}

test('the bar has a Canales button that opens the Selector', async ({ page }) => {
  await expect(canales(page)).toBeHidden();

  await moveMouse(page);
  await expect(canales(page)).toBeVisible();
  await canales(page).click();

  await expect(selector(page)).toBeVisible();
  await expect(row(page, '24 horas')).toContainText('Viendo');
  // The Selector has its own buttons: the bar steps aside.
  await expect(page.getByTestId('controls')).toBeHidden();
});

test('clicking a row tunes that Channel and closes the Selector', async ({ page }) => {
  await openWithMouse(page);

  await row(page, 'Agricultura TV').click();

  await expect(tuned(page)).toHaveText(/^agricultura tv$/i);
  await expect(page.getByTestId('banner-number')).toHaveText('003');
  await expect(selector(page)).toHaveCount(0);
});

test('hovering a row fills it with amber, like focus, and shows its ★', async ({ page }) => {
  await openWithMouse(page);
  const second = row(page, 'Radio ADN');
  const star = second.getByRole('button', { name: 'Agregar a Favoritos' });
  await expect(star).toHaveCSS('opacity', '0');

  await second.hover();

  await expect(second).toHaveAttribute('aria-selected', 'true');
  await expect(second.locator('div').first()).toHaveCSS('background-color', 'rgb(240, 138, 62)');
  await expect(star).toHaveCSS('opacity', '1');
  // Only one row is amber: the one under the mouse.
  await expect(channels(page).locator('[aria-selected="true"]')).toHaveCount(1);
});

test('clicking ★ marks a Favorito without tuning it, and Favoritos lists it', async ({ page }) => {
  await openWithMouse(page);
  await row(page, 'Radio ADN').hover();

  await row(page, 'Radio ADN').getByRole('button', { name: 'Agregar a Favoritos' }).click();

  await expect(page.getByTestId('favorite-pill')).toHaveText('★ Agregado a Favoritos');
  await expect(selector(page)).toBeVisible();
  await expect(tuned(page)).toHaveText('24 horas');
  await expect(page.getByTestId('banner-number')).toHaveText('001');
  await expect(row(page, 'Radio ADN').getByRole('button', { name: 'Quitar de Favoritos' })).toBeVisible();

  await groups(page).getByRole('option', { name: 'Favoritos' }).click();
  await expect(channels(page).getByRole('option')).toHaveCount(1);
  await expect(row(page, 'Radio ADN')).toContainText('001');

  await row(page, 'Radio ADN').hover();
  await row(page, 'Radio ADN').getByRole('button', { name: 'Quitar de Favoritos' }).click();
  await expect(channels(page).getByRole('option')).toHaveCount(0);
  await expect(selector(page)).toContainText('Haz clic en ★ en un canal para agregarlo aquí.');
});

test("clicking a Grupo lists its Channels; tuning from it keeps the Channel's Número", async ({ page }) => {
  await openWithMouse(page);

  await groups(page).getByRole('option', { name: 'Música' }).click();

  await expect(groups(page).getByRole('option', { name: 'Música' })).toHaveAttribute('aria-selected', 'true');
  await expect(channels(page).getByRole('option').first()).toContainText('Radio ADN');
  await expect(channels(page)).not.toContainText('AMERICA TV');
  await row(page, 'Radio ADN').click();
  await expect(tuned(page)).toHaveText(/^radio adn$/i);
  await expect(page.getByTestId('banner-number')).toHaveText('002');
});

test('the mouse wheel scrolls the Channels list', async ({ page }) => {
  await openWithMouse(page);
  await expect(channels(page).getByRole('option').first()).toContainText('24 horas');

  await row(page, 'Radio ADN').hover();
  await page.mouse.wheel(0, 500);

  await expect(channels(page).getByRole('option').first()).not.toContainText('24 horas');
  expect(await channels(page).getByRole('option').count()).toBeLessThanOrEqual(20);
  await page.mouse.wheel(0, -2000);
  await expect(channels(page).getByRole('option').first()).toContainText('24 horas');
});

test('the close button closes the Selector, and so does a click on the video beside it', async ({ page }) => {
  await openWithMouse(page);

  await selector(page).getByRole('button', { name: 'Cerrar' }).click();
  await expect(selector(page)).toHaveCount(0);

  await openWithMouse(page);
  await page.mouse.click(1500, 600);
  await expect(selector(page)).toHaveCount(0);
});

test('keys still drive the open Selector: Down and Enter tune the next Channel', async ({ page }) => {
  await openWithMouse(page);

  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');

  await expect(tuned(page)).toHaveText(/^radio adn$/i);
  await expect(page.getByTestId('banner-number')).toHaveText('002');
  await expect(selector(page)).toHaveCount(0);
});
