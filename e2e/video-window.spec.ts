import { expect, test, type Page } from '@playwright/test';
import { failStreams, serveLista, serveLogos } from './support';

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

test('on a computer, full screen takes only the video, not the page', async ({ page }) => {
  await page.goto('/');
  await expect(banner(page)).toContainText('24 horas');
  await page.mouse.move(900, 500);
  await page.mouse.move(960, 540);

  await page.getByRole('button', { name: 'Pantalla completa' }).click();

  await expect(page.getByRole('button', { name: 'Salir de pantalla completa' })).toBeAttached();
  const element = await page.evaluate(() => document.fullscreenElement?.getAttribute('data-testid') ?? document.fullscreenElement?.tagName);
  expect(element).toBe('video');
  expect(await page.evaluate(() => document.fullscreenElement === document.documentElement)).toBe(false);
});

test('the video may float on its own when the viewer leaves the page', async ({ page }) => {
  await page.goto('/');
  await expect(banner(page)).toContainText('24 horas');

  await expect(page.locator('video')).toHaveAttribute('autopictureinpicture', '');
});
