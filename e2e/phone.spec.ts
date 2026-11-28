import { expect, test } from '@playwright/test';
import { failStreams, serveLista, serveLogos } from './support';

test.beforeEach(async ({ page }) => {
  await serveLista(page);
  await serveLogos(page);
  await failStreams(page);
});

// A phone held upright: 390×844 CSS px, touch only.
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

const banner = (page: import('@playwright/test').Page) => page.getByRole('region', { name: 'Canal actual' });

test('on a phone held upright the Banner text is readable', async ({ page }) => {
  await page.goto('/');
  await expect(banner(page)).toContainText('Noticias');

  // Rendered size of the Banner's smallest text (its Grupo) in CSS px: font size times the stage's
  // scale. Mobile browsers settle their viewport (and fire resize) just after load, so poll.
  const renderedFontPx = () =>
    page.evaluate(() => {
      const stage = document.querySelector('[data-stage]') as HTMLElement;
      const group = document.querySelector('[data-testid="banner-group"]') as HTMLElement;
      const scale = stage.getBoundingClientRect().width / stage.offsetWidth;
      return parseFloat(getComputedStyle(group).fontSize) * scale;
    });
  await expect.poll(renderedFontPx).toBeGreaterThanOrEqual(14);
  await expect(page.locator('[data-stage]')).toHaveAttribute('data-orientation', 'portrait');
});

test('on a phone, Channels can be changed by tapping', async ({ page }) => {
  await page.goto('/');
  await expect(banner(page)).toContainText('24 horas');

  await page.getByRole('button', { name: 'Canal siguiente' }).tap();

  await expect(banner(page)).toContainText('Radio ADN');
});
