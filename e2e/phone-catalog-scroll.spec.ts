import { expect, test, type Locator, type Page } from '@playwright/test';
import { buildCatalog } from '../src/domain/playlist/countryCatalog';
import { expectListFills, failStreams, named, serveLista, serveLogos, swipe } from './support';

const lastCountry = buildCatalog({ addedUrls: [], language: 'es-AR' }).at(-1)!.name;

// The catalog sheet of a phone draws every row of the visible area while it scrolls
// (docs/tickets/fase-3/09-catalogo-iptv-org-opcional.md): a real iPhone showed one or two rows and left the rest empty.
test.use({ locale: 'es-AR', hasTouch: true, isMobile: true });

const PHONES = [
  { name: 'Pixel 7', viewport: { width: 412, height: 915 } },
  { name: 'iPhone 13', viewport: { width: 390, height: 844 } },
  { name: 'iPhone Pro Max', viewport: { width: 430, height: 932 } },
];

for (const phone of PHONES) {
  test.describe(phone.name, () => {
    test.use({ viewport: phone.viewport });

    test.beforeEach(async ({ page }) => {
      await serveLista(page);
      await serveLogos(page);
      await failStreams(page);
      await page.goto('/');
      await expect(page.getByRole('region', { name: 'Canal actual' }).getByRole('heading', { level: 1 })).toHaveText('24 horas');
    });

    async function openCatalog(page: Page) {
      const sheet = page.getByRole('dialog');
      await page.getByRole('button', { name: /^Lista:/i }).tap();
      await sheet.getByRole('button', { name: 'Explorar listas' }).tap();
      const list = sheet.getByRole('listbox', { name: 'Países' });
      await expect(list.getByRole('option').first()).toBeVisible();
      return list;
    }

    /** The rows whose box overlaps the list's box: what the viewer sees. */
    async function visibleRows(list: Locator) {
      return list.evaluate((el) => {
        const box = el.getBoundingClientRect();
        const rows = [...el.querySelectorAll('[role=option]')].map((row) => row.getBoundingClientRect());
        const rowHeight = rows[0]!.height;
        const shown = rows.filter((row) => row.bottom > box.top + 1 && row.top < box.bottom - 1).length;
        return { shown, needed: Math.floor(box.height / rowHeight) - 1, total: rows.length };
      });
    }

    const expectFilled = async (list: Locator) => {
      // The rows follow the scroll event, a frame later.
      await expect.poll(async () => {
        const { shown, needed } = await visibleRows(list);
        return shown >= needed;
      }).toBe(true);
      expect((await visibleRows(list)).total).toBeLessThan(40);
    };

    test('Explorar listas fills the sheet from the first country to the last on this phone', async ({ page }) => {
      const list = await openCatalog(page);
      await expectListFills(page, list, { mode: 'native', lastItem: named(lastCountry) });
    });

    test('a finger swipe scrolls the list and rows keep filling it @chromium-only', async ({ page }) => {
      const list = await openCatalog(page);
      const box = (await list.boundingBox())!;
      for (let i = 0; i < 6; i++) {
        await swipe(page, { x: box.x + box.width / 2, y: box.y + box.height - 40 }, -(box.height - 80));
        await page.waitForTimeout(250);
      }
      expect(await list.evaluate((el) => el.scrollTop)).toBeGreaterThan(500);
      await expectFilled(list);
    });
  });
}
