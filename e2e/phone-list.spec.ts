import { expect, test, type Locator, type Page } from '@playwright/test';
import { failStreams, serveLista, serveLogos, swipe } from './support';

// The Channels under the video, and the Selector with a finger (docs/tickets/fase-2/05-selector-telefono-y-puntero.md).
test.beforeEach(async ({ page }) => {
  await serveLista(page);
  await serveLogos(page);
  await failStreams(page);
});

// A phone held upright: 390×844 CSS px, touch only.
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

const banner = (page: Page) => page.getByRole('region', { name: 'Canal actual' });
const list = (page: Page) => page.getByRole('listbox', { name: 'Lista de canales' });
const row = (page: Page, name: string) => list(page).getByRole('option').filter({ hasText: name });
const chip = (page: Page, name: string) =>
  page.getByRole('group', { name: 'Grupos de canales' }).getByRole('button', { name, exact: true });

/** At least 44 CSS px on both sides: a finger's target. */
async function expectFingerSize(locator: Locator, minHeight = 44) {
  const box = (await locator.boundingBox())!;
  expect(box.width).toBeGreaterThanOrEqual(44);
  expect(box.height).toBeGreaterThanOrEqual(minHeight);
}

test('the Channels list sits under the buttons, virtualized, with finger-sized targets', async ({ page }) => {
  await page.goto('/');
  await expect(banner(page)).toContainText('24 horas');
  await expect(row(page, '24 horas')).toContainText('Viendo');

  const next = (await page.getByRole('button', { name: 'Canal siguiente' }).boundingBox())!;
  const chips = (await chip(page, 'Todos').boundingBox())!;
  const first = (await list(page).getByRole('option').first().boundingBox())!;
  expect(chips.y).toBeGreaterThanOrEqual(next.y + next.height);
  expect(first.y).toBeGreaterThanOrEqual(chips.y + chips.height);

  await expectFingerSize(chip(page, 'Favoritos'), 35); // The Grupo chips are compact: ~36 CSS px of touch area.
  await expectFingerSize(chip(page, 'Todos'), 35);
  await expectFingerSize(row(page, 'Radio ADN'));
  await expectFingerSize(row(page, 'Radio ADN').getByRole('button', { name: 'Agregar a Favoritos' }));
  // 106 Channels, but only the visible rows and a margin are in the DOM.
  expect(await list(page).getByRole('option').count()).toBeLessThanOrEqual(16);
});

test('tapping a row tunes it', async ({ page }) => {
  await page.goto('/');
  await expect(banner(page)).toContainText('24 horas');

  await row(page, 'Agricultura TV').tap();

  await expect(banner(page)).toContainText(/agricultura tv/i);
  await expect(row(page, 'Agricultura TV')).toContainText('Viendo');
  await expect(row(page, '24 horas')).not.toContainText('Viendo');
});

test('a chip lists only the Channels of that Grupo, and tuning from it keeps the Número', async ({ page }) => {
  await page.goto('/');
  await expect(banner(page)).toContainText('24 horas');
  await expect(chip(page, 'Todos')).toHaveAttribute('aria-pressed', 'true');

  await chip(page, 'Música').tap();

  await expect(chip(page, 'Música')).toHaveAttribute('aria-pressed', 'true');
  await expect(chip(page, 'Todos')).toHaveAttribute('aria-pressed', 'false');
  await expect(list(page).getByRole('option').first()).toContainText(/radio adn/i);
  await expect(list(page)).not.toContainText('AMERICA TV');

  await row(page, 'Radio ADN').tap();
  await expect(banner(page).getByRole('heading', { level: 1 })).toHaveText(/^radio adn$/i);
  await expect(page.getByTestId('banner-number')).toHaveText('002');
});

test('the chips slide sideways: the last Grupo is out of sight until a finger brings it', async ({ page }) => {
  await page.goto('/');
  await expect(banner(page)).toContainText('24 horas');
  const last = chip(page, 'Entretención');
  expect((await last.boundingBox())!.x).toBeGreaterThan(390);

  await last.tap(); // Playwright scrolls it into view, as a finger would.

  await expect(last).toHaveAttribute('aria-pressed', 'true');
  await expect(list(page).getByRole('option')).toHaveCount(1);
});

test('★ marks a Favorito, and the Favoritos chip lists it', async ({ page }) => {
  await page.goto('/');
  await expect(banner(page)).toContainText('24 horas');
  await chip(page, 'Favoritos').tap();
  await expect(list(page).getByRole('option')).toHaveCount(0);
  await expect(page.getByText('Toca ★ en un canal para agregarlo aquí.')).toBeVisible();
  await chip(page, 'Todos').tap();

  await row(page, 'Radio ADN').getByRole('button', { name: 'Agregar a Favoritos' }).tap();

  await expect(row(page, 'Radio ADN').getByRole('button', { name: 'Quitar de Favoritos' })).toBeVisible();
  // Marking does not tune it.
  await expect(banner(page)).toContainText('24 horas');
  await chip(page, 'Favoritos').tap();
  await expect(list(page).getByRole('option')).toHaveCount(1);
  await expect(row(page, 'Radio ADN')).toContainText('001');

  // Tuning from Favoritos makes it the Lista activa: Zapping walks the Favoritos only.
  await row(page, 'Radio ADN').tap();
  await expect(banner(page)).toContainText(/radio adn/i);
  await page.getByRole('button', { name: 'Canal siguiente' }).tap();
  await expect(banner(page)).toContainText(/radio adn/i);

  await row(page, 'Radio ADN').getByRole('button', { name: 'Quitar de Favoritos' }).tap();
  await expect(list(page).getByRole('option')).toHaveCount(0);
});

test('dragging the list scrolls it without tuning', { tag: '@chromium-only' }, async ({ page }) => {
  await page.goto('/');
  await expect(banner(page)).toContainText('24 horas');
  await expect(list(page).getByRole('option').first()).toContainText('24 horas');

  await swipe(page, { x: 195, y: 700 }, -200);

  await expect(list(page).getByRole('option').first()).not.toContainText('24 horas');
  await expect(banner(page)).toContainText('24 horas');
});

test.describe('a phone on its side', () => {
  test.use({ viewport: { width: 844, height: 390 } });

  /** The bar fades after 3 s without touches, and a slow machine can take that long: tap the video until Canales shows. */
  async function showCanales(page: Page) {
    const button = page.getByRole('button', { name: 'Canales' });
    if (!(await button.isVisible())) await page.getByTestId('video').tap({ position: { x: 640, y: 100 } });
    await expect(button).toBeVisible();
    return button;
  }

  test('has no list: the Canales button opens the Selector, and a tap tunes a row and closes it', async ({ page }) => {
    await page.goto('/');
    await expect(banner(page)).toContainText('24 horas');
    await expect(list(page)).toBeHidden();
    await page.getByTestId('video').tap();
    await expectFingerSize(await showCanales(page));

    await (await showCanales(page)).tap();

    const selector = page.getByRole('navigation', { name: 'Selector de canales' });
    await expect(selector).toBeVisible();
    const channels = selector.getByRole('listbox', { name: 'Canales' });
    const grupos = selector.getByRole('listbox', { name: 'Grupos' });
    // On a touch screen the ★ is always there, and every target is finger-sized.
    await expectFingerSize(channels.getByRole('option').nth(1));
    await expectFingerSize(channels.getByRole('option').nth(1).getByRole('button', { name: 'Agregar a Favoritos' }));
    await expectFingerSize(selector.getByRole('button', { name: 'Cerrar' }));
    await expectFingerSize(grupos.getByRole('option').nth(2));

    await grupos.getByRole('option', { name: 'Música' }).tap();
    await channels.getByRole('option').filter({ hasText: 'Radio ADN' }).tap();

    await expect(banner(page)).toContainText(/radio adn/i);
    await expect(selector).toHaveCount(0);
  });

  test('the close button closes the Selector, and so does a tap on the video beside it', async ({ page }) => {
    await page.goto('/');
    await expect(banner(page)).toContainText('24 horas');
    await page.getByTestId('video').tap();
    await (await showCanales(page)).tap();
    const selector = page.getByRole('navigation', { name: 'Selector de canales' });

    await selector.getByRole('button', { name: 'Cerrar' }).tap();
    await expect(selector).toHaveCount(0);

    await (await showCanales(page)).tap();
    await expect(selector).toBeVisible();
    await page.getByTestId('video').tap({ position: { x: 640, y: 300 } });
    await expect(selector).toHaveCount(0);
  });
});

test('a Channel tapped under the Noticias chip makes Canal siguiente stay in Noticias', async ({ page }) => {
  await page.goto('/');
  await expect(banner(page)).toContainText('24 horas');

  await chip(page, 'Noticias').tap();
  await row(page, 'CHV Noticias').tap();
  await expect(banner(page)).toContainText('CHV Noticias');
  await page.getByRole('button', { name: 'Canal siguiente' }).tap();

  await expect(banner(page)).toContainText('CNN Chile');
  await expect(page.getByTestId('banner-number')).toHaveText('026');
});
