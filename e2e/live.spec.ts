import { expect, test, type Page, type Route } from '@playwright/test';
import { playStreams, serveLista, serveLogos } from './support';

// The app stays live by itself and tells when it is not: Cargando… while playback waits for data, Sin señal when it breaks
// (docs/tickets/fase-2/10-fuera-de-vivo.md).
const banner = (page: Page) => page.getByRole('region', { name: 'Canal actual' });

test.beforeEach(async ({ page }) => {
  await serveLista(page);
  await serveLogos(page);
});

test('when playback stalls waiting for data the Banner says Cargando…, and En vivo again once it resumes', async ({ page }) => {
  await playStreams(page);
  // The second segment never arrives until the test lets it through.
  let held: Route | null = null;
  await page.route(/\/seg1\.m4s$/, (route) => (held = route));
  await page.goto('/');
  await expect(banner(page)).toContainText('En vivo');

  // Playback reaches data that is not there yet: it waits.
  await page.locator('video').evaluate((video: HTMLVideoElement) => (video.currentTime = 3));

  await expect(banner(page)).toContainText('Cargando…', { timeout: 15_000 });
  await expect(banner(page)).toBeVisible();

  const route = held as Route | null;
  await route!.fulfill({ path: 'e2e/fixtures/stream/seg1.m4s', headers: { 'access-control-allow-origin': '*' } });
  await expect(banner(page)).toContainText('En vivo', { timeout: 15_000 });
});

test('when playback breaks mid-stream the Banner says Sin señal, and ends in Canal no disponible when no Source answers', async ({ page }) => {
  await playStreams(page);
  await page.goto('/');
  await expect(banner(page)).toContainText('En vivo');

  // From here on every Source fails, and the video reports the break.
  await page.route(/\.m3u8|\/live\/|\/hls\//, (route) => route.fulfill({ status: 404 }));
  await page.locator('video').evaluate((video) => video.dispatchEvent(new Event('error')));

  await expect(banner(page)).toContainText('Sin señal');
  await expect(banner(page)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Canal no disponible' })).toBeVisible({ timeout: 30_000 });
});
