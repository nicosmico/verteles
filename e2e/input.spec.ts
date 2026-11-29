import { expect, test, type Page } from '@playwright/test';
import { failStreams, serveLista, serveLogos } from './support';

// The three ways of using Ver TV (ADR-0012): here the pointer, and the keyboard standing in for the remote.
const banner = (page: Page) => page.getByRole('region', { name: 'Canal actual' });
const channel = (page: Page) => banner(page).getByRole('heading', { level: 1 });
const controls = (page: Page) => page.getByTestId('controls');

test.beforeEach(async ({ page }) => {
  await page.clock.install();
  await serveLista(page);
  await serveLogos(page);
  await failStreams(page);
  await page.goto('/');
  await expect(channel(page)).toHaveText('24 horas');
  await expect(page.getByTestId('banner-number')).toHaveText('001');
});

/** Two moves: the first only arrives, the second is a movement. */
async function moveMouse(page: Page) {
  await page.mouse.move(400, 300);
  await page.mouse.move(420, 320);
}

test('moving the mouse shows the controls bar; 3 seconds still hide it, with the cursor', async ({ page }) => {
  await expect(controls(page)).toBeHidden();

  await moveMouse(page);
  await expect(controls(page)).toBeVisible();
  await expect(page.getByTestId('tv')).not.toHaveCSS('cursor', 'none');

  await page.clock.runFor(2500);
  await expect(controls(page)).toBeVisible();
  await page.clock.runFor(600);
  await expect(controls(page)).toBeHidden();
  await expect(page.getByTestId('tv')).toHaveCSS('cursor', 'none');

  await page.mouse.move(500, 400);
  await expect(controls(page)).toBeVisible();
});

test('a key hides the controls bar and goes back to the remote: key help, no buttons', async ({ page }) => {
  await moveMouse(page);
  await expect(controls(page)).toBeVisible();
  await expect(page.getByTestId('key-help')).toHaveCount(0);

  await page.keyboard.press('Enter');

  await expect(controls(page)).toBeHidden();
  await expect(page.getByTestId('tv')).toHaveAttribute('data-input', 'remote');
  await expect(page.getByTestId('key-help')).toContainText('Cambiar canal');
});

test('the bar changes Channel with ▲▼ and offers full screen', async ({ page }) => {
  await moveMouse(page);

  await page.getByRole('button', { name: 'Canal siguiente' }).click();
  await expect(channel(page)).toHaveText('Radio ADN');
  await expect(page.getByTestId('banner-number')).toHaveText('002');
  await page.getByRole('button', { name: 'Canal anterior' }).click();
  await expect(channel(page)).toHaveText('24 horas');
  await expect(page.getByTestId('banner-number')).toHaveText('001');
  await expect(page.getByRole('button', { name: 'Pantalla completa' })).toBeVisible();
});

test('hovering a control uses the focus style: it fills with amber', async ({ page }) => {
  await moveMouse(page);
  const next = page.getByRole('button', { name: 'Canal siguiente' });
  await expect(next).not.toHaveCSS('background-color', 'rgb(240, 138, 62)');

  await next.hover();

  await expect(next).toHaveCSS('background-color', 'rgb(240, 138, 62)');
});
