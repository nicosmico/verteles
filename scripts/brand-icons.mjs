// Rasterizes docs/design/icono-app.svg into the PNG icons (Tizen launcher, Now Playing artwork, apple-touch-icon).
// Usage: node scripts/brand-icons.mjs   (needs Playwright's Chromium, already used by the e2e tests)
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const svg = readFileSync(new URL('../docs/design/icono-app.svg', import.meta.url), 'utf8');
// [path, width, height]. Smart Hub shows Tizen TV app icons from a 512x423 PNG: a square 512 file would be
// rescaled (non-integer) by the launcher, which looks soft. The mark stays square and centered; the sides take the icon's background.
const targets = [
  ['src/platform/tizen/public/icon.png', 512, 423],
  ['public/icon-512.png', 512, 512],
  ['public/icon-192.png', 192, 192],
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
