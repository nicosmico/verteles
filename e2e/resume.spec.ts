import { expect, test, type Page } from '@playwright/test';
import { playStreams, serveLista, serveLogos } from './support';

// The app has no pause button: if the browser pauses the video on its own, playback must come back by itself.
const paused = (page: Page) => page.locator('video').evaluate((el: HTMLVideoElement) => el.paused);

test.beforeEach(async ({ page }) => {
  await serveLista(page);
  await serveLogos(page);
  await playStreams(page);
  await page.goto('/');
  await expect.poll(() => page.locator('video').evaluate((el: HTMLVideoElement) => el.currentTime > 0)).toBe(true);
});

test('a pause the app did not ask for is undone when the page is visible again', async ({ page }) => {
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.querySelector('video')!.pause();
  });
  await expect.poll(() => paused(page)).toBe(true);

  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect.poll(() => paused(page)).toBe(false);
});

test('leaving the native full screen (iPhone) resumes playback', async ({ page }) => {
  await page.evaluate(() => {
    const video = document.querySelector('video')!;
    video.pause();
    video.dispatchEvent(new Event('webkitendfullscreen'));
  });
  await expect.poll(() => paused(page)).toBe(false);
});
