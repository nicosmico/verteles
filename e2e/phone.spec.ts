import { expect, test } from '@playwright/test';
import { failStreams, serveLista, serveLogos, swipe } from './support';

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

test('on a phone held upright the Canal no disponible card sits inside the video, away from the screen top', async ({ page }) => {
  await page.goto('/');
  const card = page.getByTestId('unavailable-card');
  await expect(card).toBeVisible();
  await expect(page.getByRole('button', { name: 'Reintentar' })).toBeVisible();

  await expect.poll(async () => (await card.boundingBox())!.y).toBeGreaterThanOrEqual(8);
  const video = (await page.getByTestId('video').boundingBox())!;
  const box = (await card.boundingBox())!;
  expect(box.y + box.height).toBeLessThanOrEqual(video.y + video.height - 8);
});

test('a vertical swipe over the video does not change the Channel', { tag: '@chromium-only' }, async ({ page }) => {
  await page.goto('/');
  await expect(banner(page)).toContainText('24 horas');

  await swipe(page, { x: 195, y: 170 }, -90);
  await swipe(page, { x: 195, y: 90 }, 90);

  await page.waitForTimeout(300);
  await expect(banner(page)).toContainText('24 horas');
});

test('tapping the video shows the controls over it, and tapping again hides them', async ({ page }) => {
  await page.clock.install();
  await page.goto('/');
  await expect(banner(page)).toContainText('24 horas');
  const fullscreen = page.getByRole('button', { name: 'Pantalla completa' });
  await expect(fullscreen).toBeHidden();

  await page.getByTestId('video').tap({ position: { x: 60, y: 170 } });
  await expect(fullscreen).toBeVisible();
  expect((await fullscreen.boundingBox())!.width).toBeGreaterThanOrEqual(44);

  // Bottom left of the video: clear of the full screen button and of the sound pill (top right), which shows
  // whenever the browser happens to block sound.
  await page.getByTestId('video').tap({ position: { x: 60, y: 170 } });
  await expect(fullscreen).toBeHidden();
});

test('touch controls hide by themselves after 3 s, and pressing a control restarts the wait', async ({ page }) => {
  await page.clock.install();
  await page.goto('/');
  await expect(banner(page)).toContainText('24 horas');
  const bar = page.getByTestId('controls');
  await expect(bar).toBeHidden();

  await page.getByTestId('video').tap({ position: { x: 60, y: 170 } });
  await expect(bar).toBeVisible();

  // Upright, ▲▼ live under the video (always there): the bar holds the sound button.
  await page.clock.runFor(2000);
  await bar.locator('[data-sound-toggle]').tap();
  await page.clock.runFor(2000);
  await expect(bar).toBeVisible();
  await page.clock.runFor(1200);
  await expect(bar).toBeHidden();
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
