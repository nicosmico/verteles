import { expect, test } from '@playwright/test';
import { playStreams, serveLista, serveLogos } from './support';

// A broken logo URL is asked for once per session: scrolling the Selector re-creates rows, and they must not retry it.
test('a logo that fails to load is requested once and its row keeps showing the initial while scrolling', async ({ page }) => {
  await serveLista(page);
  await serveLogos(page);
  await playStreams(page); // Playing: OK on "Canal no disponible" would retry instead of opening the Selector.
  let requests = 0;
  // Registered last, so it wins over serveLogos: Radio ADN (Channel 2) has a broken logo.
  await page.route(/ADN_Radio_Chile\.svg/, (route) => {
    requests++;
    return route.fulfill({ status: 404 });
  });
  await page.goto('/');
  await expect(page.getByRole('region', { name: 'Canal actual' }).getByRole('heading', { level: 1 })).toHaveText('24 horas');
  await expect(page.getByRole('region', { name: 'Canal actual' })).toContainText('En vivo', { timeout: 15_000 });

  await page.keyboard.press('Enter');
  const channels = page.getByRole('navigation', { name: 'Selector de canales' }).getByRole('listbox', { name: 'Canales' });
  const adn = () => channels.getByRole('option', { name: /Radio ADN/ });
  await expect(adn()).toBeVisible();
  await expect(adn().locator('img')).toHaveCount(0);
  await expect(adn()).toContainText('R');

  for (let i = 0; i < 40; i++) await page.keyboard.press('ArrowDown');
  await expect(adn()).toHaveCount(0);
  for (let i = 0; i < 40; i++) await page.keyboard.press('ArrowUp');

  await expect(adn()).toBeVisible();
  await expect(adn().locator('img')).toHaveCount(0);
  await expect(adn()).toContainText('R');
  expect(requests).toBe(1);
});
