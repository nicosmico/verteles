import { expect, test, type Page } from '@playwright/test';
import { chileChannels, playStreams, serveLista, serveLogos, storedValue } from './support';

// Recordar la Fuente que funcionó (docs/tickets/fase-5/07-recordar-fuente.md): the next tune of a Channel
// connects straight to the Source that reached its first frame, instead of walking the dead ones again.
const banner = (page: Page) => page.getByRole('region', { name: 'Canal actual' });

// Atacama TV: its first two Sources are down and the third plays.
const atacama = chileChannels().find((channel) => channel.name === 'Atacama TV')!;
const [DEAD_1, DEAD_2, ALIVE] = atacama.sources as [string, string, string];

/** Makes the first two Sources of Atacama TV fail and counts the requests each one gets. */
async function killFirstSources(page: Page) {
  const hits = new Map<string, number>([
    [DEAD_1, 0],
    [DEAD_2, 0],
    [ALIVE, 0],
  ]);
  await playStreams(page);
  // Registered after playStreams, so it wins for these URLs.
  await page.route(
    (url) => hits.has(url.href),
    (route) => {
      const url = route.request().url();
      hits.set(url, (hits.get(url) ?? 0) + 1);
      if (url === ALIVE) return route.fallback();
      return route.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' } });
    },
  );
  return {
    dead: () => (hits.get(DEAD_1) ?? 0) + (hits.get(DEAD_2) ?? 0),
    alive: () => hits.get(ALIVE) ?? 0,
    reset: () => hits.forEach((_, url) => hits.set(url, 0)),
  };
}

async function tuneAtacama(page: Page) {
  for (const digit of String(atacama.number)) await page.keyboard.press(digit);
  await expect(page.getByTestId('banner-number')).toHaveText(String(atacama.number).padStart(3, '0'));
  await expect(banner(page)).toContainText('En vivo', { timeout: 20_000 });
}

test.beforeEach(async ({ page }) => {
  await serveLista(page);
  await serveLogos(page);
});

test('the second tune of a Channel with dead Sources connects straight to the one that worked', async ({ page }) => {
  const requests = await killFirstSources(page);
  await page.goto('/');
  await expect(banner(page)).toContainText('24 horas');

  await tuneAtacama(page);
  expect(requests.dead()).toBeGreaterThan(0);
  expect(requests.alive()).toBeGreaterThan(0);
  await expect.poll(() => storedValue(page, 'sources')).toEqual([[expect.stringContaining(atacama.key), ALIVE]]);

  // Zapping away and back tunes it again.
  await page.keyboard.press('PageUp');
  await expect(page.getByTestId('banner-number')).toHaveText(String(atacama.number + 1).padStart(3, '0'));
  requests.reset();
  await page.keyboard.press('PageDown');
  await expect(page.getByTestId('banner-number')).toHaveText(String(atacama.number).padStart(3, '0'));
  await expect(banner(page)).toContainText('En vivo', { timeout: 20_000 });

  expect(requests.dead()).toBe(0);
  expect(requests.alive()).toBeGreaterThan(0);
});

test('it is remembered across launches: the app opens on the Source that worked', async ({ page }) => {
  const requests = await killFirstSources(page);
  await page.goto('/');
  await expect(banner(page)).toContainText('24 horas');
  await tuneAtacama(page);
  await expect.poll(() => storedValue(page, 'sources')).toBeTruthy();

  requests.reset();
  await page.reload();
  await expect(banner(page)).toContainText(atacama.name);
  await expect(banner(page)).toContainText('En vivo', { timeout: 20_000 });

  expect(requests.dead()).toBe(0);
});
