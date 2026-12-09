import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { listBuildFiles, writeWorker } from '../scripts/pwa-plugin';
import { servePages } from './pagesServer';
import { failStreams, LISTA, listaOffline, serveLista, serveLogos } from './support';

const PUBLISHED = '/verteles/';
const PREVIEW = '/verteles/pr-preview/pr-7/';

const channel = (page: Page) => page.getByRole('region', { name: 'Canal actual' }).getByRole('heading', { level: 1 });

/** Waits until the page's service worker has kept the build and taken control of it. */
const controlled = (page: Page) =>
  expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller?.scriptURL ?? null), { timeout: 15_000 });

/** The worker's cache names and, per cache, the paths it holds. */
const cached = (page: Page) =>
  page.evaluate(async () => {
    const result: Record<string, string[]> = {};
    for (const name of await caches.keys()) {
      result[name] = (await (await caches.open(name)).keys()).map((request) => request.url).sort();
    }
    return result;
  });

test.beforeEach(async ({ page }) => {
  await serveLista(page);
  await serveLogos(page);
  await failStreams(page);
});

test.describe('installable', () => {
  test('the page links the manifest and the iPhone tags, and every icon the manifest names exists', async ({ page, request }) => {
    await page.goto('/');

    const manifestUrl = await page.locator('link[rel="manifest"]').evaluate((link) => (link as HTMLLinkElement).href);
    const manifest = await (await request.get(manifestUrl)).json();
    expect(manifest.display).toBe('standalone');
    for (const icon of manifest.icons as { src: string; type: string }[]) {
      const response = await request.get(new URL(icon.src, manifestUrl).href);
      expect(response.status(), icon.src).toBe(200);
      expect(response.headers()['content-type']).toBe(icon.type);
    }

    await expect(page.locator('meta[name="apple-mobile-web-app-capable"]')).toHaveAttribute('content', 'yes');
    await expect(page.locator('meta[name="apple-mobile-web-app-title"]')).toHaveAttribute('content', 'Verteles');
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#17110C');
    expect((await request.get(await page.locator('link[rel="apple-touch-icon"]').evaluate((link) => (link as HTMLLinkElement).href))).status()).toBe(200);
  });

  test('the Tizen build has no worker, no manifest and no registration code', () => {
    expect(existsSync('dist-tizen/sw.js')).toBe(false);
    expect(existsSync('dist-tizen/manifest.webmanifest')).toBe(false);
    expect(readFileSync('dist-tizen/index.html', 'utf8')).not.toContain('manifest');
    for (const file of readdirSync('dist-tizen/assets').filter((name) => name.endsWith('.js'))) {
      const code = readFileSync(join('dist-tizen/assets', file), 'utf8');
      expect(code, file).not.toContain('serviceWorker');
      expect(code, file).not.toContain('sw.js');
    }
  });
});

test.describe('service worker', () => {
  test('the first visit keeps the build, and the app then opens with the server gone', async ({ page }) => {
    const site = await servePages('dist', [PUBLISHED]);
    try {
      await page.goto(`${site.origin}${PUBLISHED}`);
      await expect(channel(page)).toHaveText('24 horas');
      await controlled(page).toBe(`${site.origin}${PUBLISHED}sw.js`);
      await page.unroute(LISTA);
    } finally {
      await site.close();
    }
    await listaOffline(page);

    const response = await page.reload();

    expect(response?.fromServiceWorker()).toBe(true);
    await expect(channel(page)).toHaveText('24 horas');
    await expect(page.getByTestId('banner-number')).toHaveText('001');
  });

  test('it keeps the files of the build and nothing else: no Lista, no stream, no logo', async ({ page }) => {
    const site = await servePages('dist', [PUBLISHED]);
    try {
      await page.goto(`${site.origin}${PUBLISHED}`);
      await expect(channel(page)).toHaveText('24 horas');
      await controlled(page).not.toBeNull();
      // Some tuning, so Lista, logos and stream requests really went by.
      await page.keyboard.press('ArrowDown');
      await expect(channel(page)).not.toHaveText('24 horas');

      const caches = await cached(page);
      expect(Object.keys(caches)).toHaveLength(1);
      expect(Object.values(caches)[0]).toEqual(listBuildFiles('dist').map((file) => `${site.origin}${PUBLISHED}${file}`).sort());
    } finally {
      await site.close();
    }
  });

  test('a PR preview registers its own worker, and the published one leaves it alone', async ({ page }) => {
    const site = await servePages('dist', [PUBLISHED, PREVIEW]);
    try {
      await page.goto(`${site.origin}${PUBLISHED}`);
      await controlled(page).toBe(`${site.origin}${PUBLISHED}sw.js`);

      // Same browser, the published worker already in charge of /verteles/: the preview still opens and works.
      await page.goto(`${site.origin}${PREVIEW}`);
      await expect(channel(page)).toHaveText('24 horas');
      await controlled(page).toBe(`${site.origin}${PREVIEW}sw.js`);

      const scopes = await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).map((registration) => registration.scope));
      expect(scopes.some((scope) => scope.endsWith(PREVIEW))).toBe(true);
      // Each worker keeps to its own cache: both are there, and the published one holds nothing of the preview.
      const caches = await cached(page);
      expect(Object.keys(caches)).toHaveLength(2);
      const published = Object.entries(caches).find(([name]) => name.startsWith(`verteles@${site.origin}${PUBLISHED}@`))!;
      expect(published[1].some((url) => url.includes('pr-preview'))).toBe(false);
    } finally {
      await site.close();
    }
  });

  test('a new release reaches the viewer on the next open, and is the saved copy from then on', async ({ page }) => {
    const root = mkdtempSync(join(tmpdir(), 'verteles-release-'));
    cpSync('dist', root, { recursive: true });
    const site = await servePages(root, [PUBLISHED]);
    try {
      await page.goto(`${site.origin}${PUBLISHED}`);
      await expect(page).toHaveTitle('Verteles');
      await controlled(page).not.toBeNull();
      const [firstCache] = Object.keys(await cached(page));

      // The next release: another index.html, and so another worker.
      const index = join(root, 'index.html');
      writeFileSync(index, readFileSync(index, 'utf8').replace('<title>Verteles</title>', '<title>Verteles 2</title>'));
      writeWorker(root, readFileSync('src/platform/web/sw.js', 'utf8'));

      await page.reload();
      await expect(page).toHaveTitle('Verteles 2');
      // The new worker installs, takes over and removes the old copy.
      await expect
        .poll(
          async () => {
            const names = Object.keys(await cached(page));
            return names.length === 1 && names[0] !== firstCache;
          },
          { timeout: 15_000 },
        )
        .toBe(true);
    } finally {
      await site.close();
    }
    await page.unroute(LISTA);
    await listaOffline(page);

    await page.reload();

    await expect(page).toHaveTitle('Verteles 2');
    await expect(channel(page)).toHaveText('24 horas');
    rmSync(root, { recursive: true, force: true });
  });
});
