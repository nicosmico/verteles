import { expect, test } from '@playwright/test';
import { failStreams, serveLista, serveLogos } from './support';

// TEMPORARY: logs the events a tap produces on WebKit, to find why row taps don't tune there. Remove after.
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

test('debug: events of a tap on a phone row', async ({ page, browserName }) => {
  await serveLista(page);
  await serveLogos(page);
  await failStreams(page);
  await page.goto('/');
  await expect(page.getByRole('region', { name: 'Canal actual' })).toContainText('24 horas');
  await page.evaluate(() => {
    const log: string[] = [];
    (window as unknown as { __log: string[] }).__log = log;
    for (const type of ['touchstart', 'touchend', 'pointerdown', 'pointerup', 'pointercancel', 'mousedown', 'mouseup', 'click', 'contextmenu']) {
      document.addEventListener(
        type,
        (event) => {
          const target = event.target as HTMLElement;
          const pt = (event as PointerEvent).pointerType ?? '';
          log.push(`${type}${pt ? `(${pt})` : ''} -> ${target.tagName}.${String(target.className).slice(0, 40)} prevented=${event.defaultPrevented}`);
        },
        { capture: true },
      );
    }
  });
  const row = page.getByRole('listbox', { name: 'Lista de canales' }).getByRole('option').filter({ hasText: 'Agricultura TV' });
  const box = await row.boundingBox();
  const cursor = await row.evaluate((el) => getComputedStyle(el).cursor);
  const hit = await page.evaluate(({ x, y }) => {
    const el = document.elementFromPoint(x, y) as HTMLElement | null;
    return el ? `${el.tagName}.${String(el.className).slice(0, 40)}` : 'none';
  }, { x: box!.x + box!.width / 2, y: box!.y + box!.height / 2 });
  await row.tap();
  await page.waitForTimeout(800);
  const log = await page.evaluate(() => (window as unknown as { __log: string[] }).__log);
  const banner = await page.getByRole('region', { name: 'Canal actual' }).textContent();
  const report = [`engine=${browserName}`, `box=${JSON.stringify(box)}`, `cursor=${cursor}`, `hit=${hit}`, `banner=${banner}`, ...log].join('\n');
  // Fail on purpose so the report shows up in the CI log.
  expect(report).toBe('see the report');
});
