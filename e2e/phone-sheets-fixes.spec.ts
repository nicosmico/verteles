import { expect, test, type Page } from '@playwright/test';
import { failStreams, serveLista, serveLogos } from './support';

// Review fixes of the phone sheets and rows (docs/tickets/fase-3/07-telefono-y-puntero.md).
const headers = { 'access-control-allow-origin': '*' };

test.beforeEach(async ({ page }) => {
  await serveLista(page);
  await serveLogos(page);
  await failStreams(page);
  await page.route('https://lists.test/**', (route) => route.fulfill({ body: '#EXTM3U\n#EXTINF:-1,Uno\nhttps://streams.test/1.m3u8\n', headers }));
});

const tuned = (page: Page) => page.getByRole('region', { name: 'Canal actual' }).getByRole('heading', { level: 1 });
const list = (page: Page) => page.getByRole('listbox', { name: 'Lista de canales' });
const sheet = (page: Page) => page.getByRole('dialog');
const listButton = (page: Page) => page.getByRole('button', { name: /^Lista:/i });

async function start(page: Page) {
  await page.goto('/');
  await expect(tuned(page)).toHaveText('24 horas');
}

test.describe('a narrow desktop window with a mouse', { tag: '@chromium-only' }, () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('a right click on a Channel row opens its Opciones del canal', async ({ page }) => {
    await start(page);
    await list(page).getByRole('option').filter({ hasText: 'Radio ADN' }).click({ button: 'right' });
    await expect(sheet(page)).toBeVisible();
    await expect(sheet(page)).toContainText('Radio ADN');
    await expect(tuned(page)).toHaveText('24 horas');
  });

  test('a row is not text: a long press selects nothing', async ({ page }) => {
    await start(page);
    const row = list(page).getByRole('option').first().locator('> div');
    await expect(row).toHaveCSS('user-select', 'none');
  });
});

test.describe('a phone held upright', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  async function openAdd(page: Page) {
    await listButton(page).tap();
    await sheet(page).getByRole('button', { name: 'Agregar por URL' }).tap();
  }

  test('the Agregar lista sheet rises above the on-screen keyboard', async ({ page }) => {
    await start(page);
    await openAdd(page);
    // A keyboard that covers the bottom 320 px: only the visual viewport shrinks.
    await page.evaluate(() => {
      const viewport = window.visualViewport!;
      Object.defineProperty(viewport, 'height', { configurable: true, get: () => window.innerHeight - 320 });
      viewport.dispatchEvent(new Event('resize'));
    });
    await expect.poll(async () => (await sheet(page).getByRole('button', { name: 'Cancelar' }).boundingBox())!.y + 44).toBeLessThanOrEqual(844 - 320);
    const buttons = await sheet(page).getByRole('button', { name: 'Agregar', exact: true }).boundingBox();
    expect(buttons!.y).toBeGreaterThan(0);
  });

  test('with text typed, a tap outside or Esc keeps Agregar por URL; Cancelar still goes back', async ({ page }) => {
    await start(page);
    await openAdd(page);
    await page.getByLabel('URL', { exact: true }).fill('https://lists.test/a.m3u');

    await page.touchscreen.tap(195, 40);
    await expect(sheet(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(sheet(page)).toBeVisible();
    await expect(page.getByLabel('URL', { exact: true })).toHaveValue('https://lists.test/a.m3u');

    await sheet(page).getByRole('button', { name: 'Cancelar' }).tap();
    await expect(sheet(page).getByRole('button', { name: 'Agregar por URL' })).toBeVisible();
    // Nothing typed any more: a tap outside closes it as usual.
    await page.touchscreen.tap(195, 40);
    await expect(sheet(page)).toHaveCount(0);
  });

  test('turning the phone closes an open sheet', async ({ page }) => {
    await start(page);
    await listButton(page).tap();
    await expect(sheet(page)).toBeVisible();
    await page.setViewportSize({ width: 844, height: 390 });
    await expect(sheet(page)).toHaveCount(0);
  });
});

test.describe('a short screen', { tag: '@chromium-only' }, () => {
  test.use({ viewport: { width: 320, height: 568 } });

  test('Ajustes → Canales ocultos fits inside the sheet', async ({ page }) => {
    await start(page);
    for (let hidden = 0; hidden < 3; hidden++) {
      await list(page).getByRole('option').nth(1).click({ button: 'right' });
      await sheet(page).getByRole('button', { name: 'Ocultar canal' }).click();
    }
    await listButton(page).click();
    await sheet(page).getByRole('button', { name: 'Ajustes' }).click();
    await sheet(page).getByRole('button', { name: /Canales ocultos/ }).click();
    await expect(sheet(page).getByRole('option').first()).toBeVisible();
    const box = (await sheet(page).boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(568);
    const last = (await sheet(page).getByRole('option').last().boundingBox())!;
    expect(last.y + last.height).toBeLessThanOrEqual(568);
  });
});

test.describe('a 320 px wide phone', () => {
  test.use({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true });

  test('the rows and the sheet grip are at least 44 CSS px', async ({ page }) => {
    await start(page);
    const row = (await list(page).getByRole('option').first().boundingBox())!;
    expect(row.height).toBeGreaterThanOrEqual(44);
    await listButton(page).tap();
    await expect(sheet(page)).toBeVisible();
    await page.waitForTimeout(400);
    const grip = (await page.getByTestId('sheet-grip').boundingBox())!;
    // 44 CSS px drawn through the scaled stage can come out a hair short in floating point (43.99998).
    expect(grip.height).toBeGreaterThanOrEqual(43.99);
  });
});

test.describe('a phone on its side', () => {
  test.use({ viewport: { width: 915, height: 412 }, hasTouch: true, isMobile: true });

  test('Listas and Ajustes are pinned in view below the scrolling Grupos, and the Lista name is whole', async ({ page }) => {
    await start(page);
    const button = page.getByRole('button', { name: 'Canales' });
    if (!(await button.isVisible())) await page.getByTestId('video').tap({ position: { x: 640, y: 100 } });
    await button.tap();
    const selector = page.getByRole('navigation', { name: 'Selector de canales' });
    const groups = selector.getByRole('listbox', { name: 'Grupos' });
    for (const name of ['Listas', 'Ajustes']) {
      const box = (await groups.getByRole('option', { name, exact: true }).boundingBox())!;
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.y + box.height).toBeLessThanOrEqual(412);
    }
    const title = (await page.getByTestId('list-title').boundingBox())!;
    const all = (await groups.getByRole('option', { name: 'Todos' }).boundingBox())!;
    // Whole: its text is not cut by its own box.
    expect(await page.getByTestId('list-title').evaluate((el) => el.scrollHeight <= el.clientHeight + 1)).toBe(true);
    expect(title.y + title.height).toBeLessThanOrEqual(all.y + 1);
    // The Grupos scroll, the pinned rows do not move.
    const before = (await groups.getByRole('option', { name: 'Ajustes', exact: true }).boundingBox())!;
    await groups.getByRole('option', { name: 'Todos' }).evaluate((el) => el.parentElement!.parentElement!.parentElement!.scrollBy(0, 200));
    const after = (await groups.getByRole('option', { name: 'Ajustes', exact: true }).boundingBox())!;
    expect(after.y).toBe(before.y);
  });
});
