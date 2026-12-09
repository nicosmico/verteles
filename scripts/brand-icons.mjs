// Rasterizes docs/design/icono-app.svg into the PNG icons (Tizen launcher, Now Playing artwork, apple-touch-icon, web app manifest),
// and public/favicon.svg into favicon.png, the 32 px fallback for browsers without SVG favicons (transparent corners).
// Usage: node scripts/brand-icons.mjs   (needs Playwright's Chromium, already used by the e2e tests)
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const appIcon = read('docs/design/icono-app.svg');
const favicon = read('public/favicon.svg');
// [path, width, height, svg]. The Tizen 9 launcher draws square icons (a non-square PNG gets letterboxed) and on a 4K panel
// it draws them above 512 px, so the Tizen icon is a 1024x1024 square: the launcher downsamples instead of upscaling.
const targets = [
  ['src/platform/tizen/public/icon.png', 1024, 1024, appIcon],
  ['public/icon-512.png', 512, 512, appIcon],
  ['public/icon-192.png', 192, 192, appIcon],
  // The same full-bleed drawing: its content sits inside the 80 % safe zone, so Android can crop it to a circle or a drop.
  ['public/icon-maskable-512.png', 512, 512, appIcon],
  ['public/apple-touch-icon.png', 180, 180, appIcon],
  ['public/favicon.png', 32, 32, favicon],
];

const browser = await chromium.launch();
try {
  for (const [path, width, height, svg] of targets) {
    const page = await browser.newPage({ viewport: { width, height } });
    const background = svg === favicon ? 'transparent' : '#17110C';
    await page.setContent(
      `<style>html,body{margin:0;background:${background}}body{width:${width}px;height:${height}px;display:flex;justify-content:center}svg{display:block;width:${height}px;height:${height}px}</style>${svg}`,
    );
    await page.screenshot({ path: new URL(`../${path}`, import.meta.url).pathname, omitBackground: svg === favicon });
    await page.close();
    console.log(`${path} (${width}x${height})`);
  }
} finally {
  await browser.close();
}
