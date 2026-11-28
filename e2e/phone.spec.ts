import { expect, test, type Page } from '@playwright/test';
import { failStreams, serveLista, serveLogos } from './support';

test.beforeEach(async ({ page }) => {
  await serveLista(page);
  await serveLogos(page);
  await failStreams(page);
});

// A phone held upright: 390×844 CSS px, touch only.
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

const banner = (page: import('@playwright/test').Page) => page.getByRole('region', { name: 'Canal actual' });

test('on a phone held upright the Banner text is readable', async ({ page }) => {
  await page.goto('/');
  await expect(banner(page)).toContainText('Noticias');

  // Rendered size of the Banner's smallest text (its Grupo) in CSS px: font size times the stage's
  // scale. Mobile browsers settle their viewport (and fire resize) just after load, so poll.
  const renderedFontPx = () =>
    page.evaluate(() => {
      const stage = document.querySelector('[data-stage]') as HTMLElement;
      const group = document.querySelector('[data-testid="banner-group"]') as HTMLElement;
      const scale = stage.getBoundingClientRect().width / stage.offsetWidth;
      return parseFloat(getComputedStyle(group).fontSize) * scale;
    });
  await expect.poll(renderedFontPx).toBeGreaterThanOrEqual(14);
  await expect(page.locator('[data-stage]')).toHaveAttribute('data-orientation', 'portrait');
});

test('on a phone held upright, Siguiente and Anterior change Channels', async ({ page }) => {
  await page.goto('/');
  await expect(banner(page)).toContainText('24 horas');

  await page.getByRole('button', { name: 'Canal siguiente' }).tap();
  await expect(banner(page)).toContainText('Radio ADN');

  await page.getByRole('button', { name: 'Canal anterior' }).tap();
  await expect(banner(page)).toContainText('24 horas');
});

test('on a phone held upright: video on top, then the Banner as a card that never hides, then the buttons', async ({ page }) => {
  await page.goto('/');
  await expect(banner(page)).toContainText('24 horas');

  const video = (await page.getByTestId('video').boundingBox())!;
  const card = (await banner(page).boundingBox())!;
  const next = (await page.getByRole('button', { name: 'Canal siguiente' }).boundingBox())!;
  const previous = (await page.getByRole('button', { name: 'Canal anterior' }).boundingBox())!;

  expect(video.y).toBe(0);
  expect(video.width / video.height).toBeCloseTo(16 / 9, 1);
  expect(card.y).toBeGreaterThanOrEqual(video.y + video.height);
  expect(next.y).toBeGreaterThanOrEqual(card.y + card.height);
  // Tap targets: at least 44 CSS px on both sides.
  for (const button of [next, previous]) {
    expect(button.width).toBeGreaterThanOrEqual(44);
    expect(button.height).toBeGreaterThanOrEqual(44);
  }
  // Under the video the Banner stays: no 4-second timer takes it away.
  await page.waitForTimeout(4500);
  await expect(banner(page)).toBeVisible();
});

/** A finger drag from (x, y) by (0, dy): the browser sees real touch events, as on a phone. */
async function swipe(page: Page, from: { x: number; y: number }, dy: number) {
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', y: number) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: from.x, y }] });
  await touch('touchStart', from.y);
  for (const step of [0.25, 0.5, 0.75, 1]) await touch('touchMove', from.y + dy * step);
  await touch('touchEnd', from.y + dy);
}

test('swiping up over the video zaps to the next Channel; swiping down, to the previous one', async ({ page }) => {
  await page.goto('/');
  await expect(banner(page)).toContainText('24 horas');

  await swipe(page, { x: 195, y: 170 }, -90);
  await expect(banner(page)).toContainText('Radio ADN');

  await swipe(page, { x: 195, y: 90 }, 90);
  await expect(banner(page)).toContainText('24 horas');
});

test('a short drag over the video is not a swipe', async ({ page }) => {
  await page.goto('/');
  await expect(banner(page)).toContainText('24 horas');

  await swipe(page, { x: 195, y: 120 }, -30);

  await page.waitForTimeout(300);
  await expect(banner(page)).toContainText('24 horas');
});

test('tapping the video shows the controls over it, and tapping again hides them', async ({ page }) => {
  await page.goto('/');
  await expect(banner(page)).toContainText('24 horas');
  const fullscreen = page.getByRole('button', { name: 'Pantalla completa' });
  await expect(fullscreen).toBeHidden();

  await page.getByTestId('video').tap();
  await expect(fullscreen).toBeVisible();
  expect((await fullscreen.boundingBox())!.width).toBeGreaterThanOrEqual(44);

  // Bottom left of the video: clear of the full screen button and of the sound pill (top right), which shows
  // whenever the browser happens to block sound.
  await page.getByTestId('video').tap({ position: { x: 60, y: 170 } });
  await expect(fullscreen).toBeHidden();
});

test.describe('a phone on its side', () => {
  test.use({ viewport: { width: 844, height: 390 } });

  test('uses the TV canvas: tapping the video shows ▲▼ and full screen, big enough for a finger', async ({ page }) => {
    await page.goto('/');
    await expect(banner(page)).toContainText('24 horas');
    await expect(page.locator('[data-stage]')).toHaveAttribute('data-orientation', 'landscape');
    const next = page.getByRole('button', { name: 'Canal siguiente' });
    await expect(next).toBeHidden();

    await page.getByTestId('video').tap();
    await expect(next).toBeVisible();
    const box = (await next.boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);

    await next.tap();
    await expect(banner(page)).toContainText('Radio ADN');
  });
});
