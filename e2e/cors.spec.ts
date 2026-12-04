import { expect, test, type Page } from '@playwright/test';
import { serveLista, serveLogos } from './support';

// Many stream servers send no CORS headers: hls.js cannot load them in a browser, but the browser's own HLS can
// (docs/specs/fase-5-chile-completo.md, "Streams sin CORS").
const STREAM = /\.m3u8|\/live\/|\/hls\//;
const SEGMENT = /\/(init\.mp4|seg\d+\.m4s)$/;
const banner = (page: Page) => page.getByRole('region', { name: 'Canal actual' });

/**
 * Every Source is a VP9 stream a browser can play, but the page cannot read it. Playwright's `fulfill` does not
 * enforce CORS, so the block is what the page sees when CORS refuses a request: a script request (hls.js: XHR or
 * fetch) fails with status 0, while the media element (the browser's own HLS) loads it, as media loads need no CORS.
 */
async function streamsWithoutCors(page: Page) {
  const scripted = (type: string) => type === 'xhr' || type === 'fetch';
  await page.route(STREAM, (route) =>
    scripted(route.request().resourceType())
      ? route.abort('failed')
      : route.fulfill({ path: 'e2e/fixtures/stream/index.m3u8', contentType: 'application/vnd.apple.mpegurl' }),
  );
  await page.route(SEGMENT, (route) =>
    scripted(route.request().resourceType())
      ? route.abort('failed')
      : route.fulfill({ path: `e2e/fixtures/stream/${SEGMENT.exec(new URL(route.request().url()).pathname)![1]}` }),
  );
}

/** What the browser says about playing HLS itself. */
const canPlayHlsNatively = (page: Page, answer: '' | 'maybe') =>
  page.addInitScript((value) => {
    const original = HTMLMediaElement.prototype.canPlayType;
    HTMLMediaElement.prototype.canPlayType = function (type: string) {
      return /mpegurl/i.test(type) ? value : original.call(this, type);
    };
  }, answer);

test.beforeEach(async ({ page }) => {
  await serveLista(page);
  await serveLogos(page);
});

test.setTimeout(60_000);

test('a stream without CORS plays through the browser own HLS when the browser has it', async ({ page }) => {
  await canPlayHlsNatively(page, 'maybe');
  await streamsWithoutCors(page);
  await page.goto('/');

  await expect(banner(page)).toContainText('En vivo', { timeout: 15_000 });
  await expect(page.getByTestId('unavailable-card')).toHaveCount(0);
  await expect.poll(() => page.locator('video').evaluate((video: HTMLVideoElement) => video.currentTime), { timeout: 10_000 }).toBeGreaterThan(0);
  // The same Source: it was not skipped to the next one.
  expect(await page.locator('video').evaluate((video: HTMLVideoElement) => video.src)).toMatch(/^https:\/\//);
});

test('when the browser cannot play HLS itself and every Source blocks CORS, the card says the Channel works on the TV app', async ({ page }) => {
  await canPlayHlsNatively(page, '');
  await streamsWithoutCors(page);
  await page.goto('/');

  await expect(page.getByRole('heading', { name: 'Este canal no se puede ver en el navegador' })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText('Probablemente funciona en la app del televisor.')).toBeVisible();
  await expect(page.getByText('Probamos su fuente')).toHaveCount(0);
  await expect(page.getByTestId('unavailable-card').getByText('Reintentar')).toBeVisible();
});

test('a Source that answers 404 keeps the generic Canal no disponible card', async ({ page }) => {
  await canPlayHlsNatively(page, '');
  await page.route(STREAM, (route) => route.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' } }));
  await page.goto('/');

  await expect(page.getByRole('heading', { name: 'Canal no disponible' })).toBeVisible({ timeout: 30_000 });
});
