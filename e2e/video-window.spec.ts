import { expect, test, type Page } from '@playwright/test';
import { failStreams, playStreams, serveLista, serveLogos } from './support';

// Full screen and the floating video (Ventana flotante) on the web (docs/tickets/fase-2/08-pantalla-completa-y-ventana-flotante.md).
// The test browser has neither an iPhone's video-only full screen nor a real floating window: each test fakes
// what a browser exposes and checks the button uses it.
const calls = (page: Page, name: string) => page.evaluate((key) => (window as unknown as Record<string, number>)[key] ?? 0, name);

/** An iPhone: no full screen for the page, only for a <video> (webkitEnterFullscreen). */
const likeAnIphone = (page: Page) =>
  page.addInitScript(() => {
    Object.defineProperty(Element.prototype, 'requestFullscreen', { value: undefined, configurable: true });
    Object.defineProperty(Document.prototype, 'fullscreenEnabled', { get: () => false, configurable: true });
    Object.defineProperty(HTMLVideoElement.prototype, 'webkitEnterFullscreen', {
      value() {
        (window as unknown as Record<string, number>).videoFullscreen = ((window as unknown as Record<string, number>).videoFullscreen ?? 0) + 1;
      },
      configurable: true,
    });
  });

/** A browser with the Picture-in-Picture API. */
const withPictureInPicture = (page: Page) =>
  page.addInitScript(() => {
    Object.defineProperty(Document.prototype, 'pictureInPictureEnabled', { get: () => true, configurable: true });
    Object.defineProperty(HTMLVideoElement.prototype, 'requestPictureInPicture', {
      value() {
        (window as unknown as Record<string, number>).pictureInPicture = ((window as unknown as Record<string, number>).pictureInPicture ?? 0) + 1;
        return Promise.resolve({});
      },
      configurable: true,
    });
  });

const withoutPictureInPicture = (page: Page) =>
  page.addInitScript(() => {
    Object.defineProperty(Document.prototype, 'pictureInPictureEnabled', { get: () => false, configurable: true });
    Object.defineProperty(HTMLVideoElement.prototype, 'requestPictureInPicture', { value: undefined, configurable: true });
  });

const banner = (page: Page) => page.getByRole('region', { name: 'Canal actual' });

test.beforeEach(async ({ page }) => {
  await serveLista(page);
  await serveLogos(page);
  await failStreams(page);
});

test.describe('on an iPhone held upright', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('the full screen button puts the video in full screen, since the page cannot be', async ({ page }) => {
    await likeAnIphone(page);
    await page.goto('/');
    await expect(banner(page)).toContainText('24 horas');

    await page.getByTestId('video').tap({ position: { x: 60, y: 170 } });
    await page.getByRole('button', { name: 'Pantalla completa' }).tap();

    expect(await calls(page, 'videoFullscreen')).toBe(1);
  });
});

test('with a mouse, the bar has a Ventana flotante button where the browser supports it', async ({ page }) => {
  await withPictureInPicture(page);
  await page.goto('/');
  await expect(banner(page)).toContainText('24 horas');
  await page.mouse.move(900, 500);
  await page.mouse.move(960, 540);

  await page.getByRole('button', { name: 'Ventana flotante' }).click();

  expect(await calls(page, 'pictureInPicture')).toBe(1);
});

test('without the Picture-in-Picture API there is no Ventana flotante button', async ({ page }) => {
  await withoutPictureInPicture(page);
  await page.goto('/');
  await expect(banner(page)).toContainText('24 horas');
  await page.mouse.move(900, 500);
  await page.mouse.move(960, 540);

  await expect(page.getByRole('button', { name: 'Pantalla completa' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ventana flotante' })).toHaveCount(0);
});

test.describe('on a computer, in full screen', () => {
  const enterFullscreen = async (page: Page) => {
    await page.goto('/');
    await expect(banner(page)).toContainText('24 horas');
    await page.mouse.move(900, 500);
    await page.mouse.move(960, 540);
    await page.getByRole('button', { name: 'Pantalla completa' }).click();
    await expect(page.getByRole('button', { name: 'Salir de pantalla completa' })).toBeAttached();
  };
  const inFullscreen = (page: Page, testId: string) =>
    page.evaluate((id) => !!document.fullscreenElement?.querySelector(`[data-testid="${id}"]`), testId);

  test('the page is not what goes full screen, but its canvas with the controls and the Banner inside', async ({ page }) => {
    await enterFullscreen(page);

    expect(await page.evaluate(() => document.fullscreenElement === document.documentElement)).toBe(false);
    expect(await page.evaluate(() => document.fullscreenElement?.hasAttribute('data-fullscreen-root'))).toBe(true);
    expect(await inFullscreen(page, 'video')).toBe(true);
    expect(await inFullscreen(page, 'controls')).toBe(true);
    expect(await page.evaluate(() => !!document.fullscreenElement?.querySelector('[aria-label="Canal actual"]'))).toBe(true);
  });

  test('moving the mouse shows the bar, and Salir de pantalla completa leaves full screen', async ({ page }) => {
    await enterFullscreen(page);
    await page.mouse.move(700, 400);
    await page.mouse.move(760, 440);

    const exit = page.getByRole('button', { name: 'Salir de pantalla completa' });
    await expect(exit).toBeVisible();
    await page.screenshot({ path: '/tmp/claude-0/-home-user-verteles/4c77cf80-8534-56d1-914f-c3e73fd2d785/scratchpad/t08-fullscreen.png' });
    await exit.click();

    await expect.poll(() => page.evaluate(() => document.fullscreenElement === null)).toBe(true);
    await expect(page.getByRole('button', { name: 'Pantalla completa' })).toBeAttached();
  });

  test('the buttons still change the Channel', async ({ page }) => {
    await enterFullscreen(page);
    await page.mouse.move(700, 400);
    await page.mouse.move(760, 440);

    await page.getByRole('button', { name: 'Canal siguiente' }).click();

    await expect(banner(page)).not.toContainText('24 horas');
    expect(await page.evaluate(() => document.fullscreenElement !== null)).toBe(true);
  });
});

test.describe('in full screen, the controls and the Banner come together and go by themselves', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install();
    await serveLista(page);
    await serveLogos(page);
    await playStreams(page);
  });

  test('a mouse move shows both, and after 3 seconds without moving both hide', async ({ page }) => {
    await page.goto('/');
    await expect(banner(page)).toContainText('En vivo');
    await page.mouse.move(900, 500);
    await page.mouse.move(960, 540);
    await page.getByRole('button', { name: 'Pantalla completa' }).click();
    await expect(page.getByRole('button', { name: 'Salir de pantalla completa' })).toBeAttached();

    await page.clock.runFor(5000);
    await expect(banner(page)).toBeHidden();
    await expect(page.getByTestId('controls')).toBeHidden();

    await page.mouse.move(700, 400);
    await page.mouse.move(760, 440);
    await expect(banner(page)).toBeVisible();
    await expect(page.getByTestId('controls')).toBeVisible();

    await page.clock.runFor(2500);
    await expect(banner(page)).toBeVisible();
    await page.clock.runFor(700);
    await expect(banner(page)).toBeHidden();
    await expect(page.getByTestId('controls')).toBeHidden();
  });

  test.describe('on a touch screen', () => {
    test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });

    // Landscape is what Android gives in full screen once the orientation is locked.
    test('a tap shows both, they hide by themselves, and a tap on shown controls hides them', async ({ page }) => {
      await page.goto('/');
      await expect(banner(page)).toContainText('En vivo');
      await page.clock.runFor(5000);
      await page.touchscreen.tap(420, 200);
      await page.getByRole('button', { name: 'Pantalla completa' }).tap();
      await expect(page.getByRole('button', { name: 'Salir de pantalla completa' })).toBeAttached();

      // Leaving the pinned controls (outside full screen) with a tap, then the full screen behaviour.
      await page.touchscreen.tap(420, 200);
      await page.clock.runFor(5000);
      await expect(banner(page)).toBeHidden();
      await expect(page.getByTestId('controls')).toBeHidden();

      await page.touchscreen.tap(420, 200);
      await expect(banner(page)).toBeVisible();
      await expect(page.getByTestId('controls')).toBeVisible();
      await page.clock.runFor(3200);
      await expect(banner(page)).toBeHidden();
      await expect(page.getByTestId('controls')).toBeHidden();

      await page.touchscreen.tap(420, 200);
      await expect(page.getByTestId('controls')).toBeVisible();
      await page.touchscreen.tap(420, 200);
      await expect(page.getByTestId('controls')).toBeHidden();
      await expect(banner(page)).toBeHidden();
    });
  });
});

test.describe('on an Android phone', () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });

  test('full screen turns the phone to landscape, and leaving it gives the orientation back', async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as Record<string, unknown>;
      w.orientationLocks = [];
      w.orientationUnlocks = 0;
      Object.defineProperty(Screen.prototype, 'orientation', {
        value: {
          lock: (type: string) => ((w.orientationLocks as string[]).push(type), Promise.resolve()),
          unlock: () => ((w.orientationUnlocks as number)++, undefined),
        },
        configurable: true,
      });
    });
    await page.goto('/');
    await expect(banner(page)).toContainText('24 horas');
    await page.getByTestId('video').tap({ position: { x: 60, y: 170 } });

    await page.getByRole('button', { name: 'Pantalla completa' }).tap();
    await expect.poll(() => page.evaluate(() => (window as unknown as { orientationLocks: string[] }).orientationLocks)).toEqual(['landscape']);
    expect(await calls(page, 'orientationUnlocks')).toBe(0);

    await page.getByRole('button', { name: 'Salir de pantalla completa' }).tap();
    await expect.poll(() => calls(page, 'orientationUnlocks')).toBe(1);
  });
});

test('the video may float on its own when the viewer leaves the page', async ({ page }) => {
  await page.goto('/');
  await expect(banner(page)).toContainText('24 horas');

  await expect(page.locator('video')).toHaveAttribute('autopictureinpicture', '');
});
