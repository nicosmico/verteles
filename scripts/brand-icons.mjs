// Rasterizes docs/design/icono-app.svg into the PNG icons (Tizen launcher, Now Playing artwork, apple-touch-icon, web app manifest).
// Usage: node scripts/brand-icons.mjs   (needs Playwright's Chromium, already used by the e2e tests)
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const svg = readFileSync(new URL('../docs/design/icono-app.svg', import.meta.url), 'utf8');
// [path, width, height]. The Tizen 9 launcher draws square icons (a non-square PNG gets letterboxed) and on a 4K panel
// it draws them above 512 px, so the Tizen icon is a 1024x1024 square: the launcher downsamples instead of upscaling.
const targets = [
  ['src/platform/tizen/public/icon.png', 1024, 1024],
  ['public/icon-512.png', 512, 512],
  ['public/icon-192.png', 192, 192],
  // The same full-bleed drawing: its content sits inside the 80 % safe zone, so Android can crop it to a circle or a drop.
  ['public/icon-maskable-512.png', 512, 512],
  ['public/apple-touch-icon.png', 180, 180],
];

const browser = await chromium.launch();
try {
  for (const [path, width, height] of targets) {
    const page = await browser.newPage({ viewport: { width, height } });
    await page.setContent(
      `<style>html,body{margin:0;background:#17110C}body{width:${width}px;height:${height}px;display:flex;justify-content:center}svg{display:block;width:${height}px;height:${height}px}</style>${svg}`,
    );
    await page.screenshot({ path: new URL(`../${path}`, import.meta.url).pathname, omitBackground: false });
    await page.close();
    console.log(`${path} (${width}x${height})`);
  }
} finally {
  await browser.close();
}
