// Rasterizes docs/design/icono-app.svg into the PNG icons (Tizen launcher, Now Playing artwork, apple-touch-icon).
// Usage: node scripts/brand-icons.mjs   (needs Playwright's Chromium, already used by the e2e tests)
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const svg = readFileSync(new URL('../docs/design/icono-app.svg', import.meta.url), 'utf8');
const targets = [
  ['src/platform/tizen/public/icon.png', 512],
  ['public/icon-512.png', 512],
  ['public/icon-192.png', 192],
  ['public/apple-touch-icon.png', 180],
];

const browser = await chromium.launch();
try {
  for (const [path, size] of targets) {
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    await page.setContent(
      `<style>html,body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`,
    );
    await page.screenshot({ path: new URL(`../${path}`, import.meta.url).pathname, omitBackground: false });
    await page.close();
    console.log(`${path} (${size}x${size})`);
  }
} finally {
  await browser.close();
}
