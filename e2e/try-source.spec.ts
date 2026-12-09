import { expect, test, type Page } from '@playwright/test';
import { chileChannels, playStreams, serveLista, serveLogos, storedValue } from './support';

// Probar otra fuente (docs/tickets/fase-5/10-probar-otra-fuente.md): a Source can play and still show something that is
// not the Channel (stripes, a still image), which the tuner cannot notice. The viewer skips to the next Source from
// Opciones del canal, and the Channel opens on it from then on (Fuente recordada). The phone's sheet is in
// phone-try-source.spec.ts.
const banner = (page: Page) => page.getByRole('region', { name: 'Canal actual' });
const selector = (page: Page) => page.getByRole('navigation', { name: 'Selector de canales' });
const channels = (page: Page) => selector(page).getByRole('listbox', { name: 'Canales' });
const row = (page: Page, name: string) => channels(page).getByRole('option').filter({ hasText: name });
const menu = (page: Page) => selector(page).getByRole('menu', { name: 'Opciones del canal' });
const notice = (page: Page) => page.getByTestId('favorite-pill');

// Atacama TV has three Sources. Here all of them play: the first is "good but wrong".
const atacama = chileChannels().find((channel) => channel.name === 'Atacama TV')!;
const [FIRST, SECOND, THIRD] = atacama.sources as [string, string, string];
// The Channel listed right after it.
const neighbor = chileChannels()[chileChannels().indexOf(atacama) + 1]!;

/** Counts the requests each Source of Atacama TV gets; every one of them plays. */
async function watchSources(page: Page) {
  const hits = new Map<string, number>([
    [FIRST, 0],
    [SECOND, 0],
    [THIRD, 0],
  ]);
  await playStreams(page);
  // Registered after playStreams, so it wins for these URLs.
  await page.route(
    (url) => hits.has(url.href),
    (route) => {
      const url = route.request().url();
      hits.set(url, (hits.get(url) ?? 0) + 1);
      return route.fallback();
    },
  );
  return {
    count: (url: string) => hits.get(url) ?? 0,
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

test.describe('on a TV remote', () => {
  async function start(page: Page) {
    const sources = await watchSources(page);
    await page.goto('/');
    await expect(banner(page)).toContainText('24 horas');
    await expect(banner(page)).toContainText('En vivo', { timeout: 15_000 });
    return sources;
  }

  /** Opciones del canal of the focused row. */
  async function openOptions(page: Page) {
    await page.keyboard.press('Enter');
    await expect(selector(page)).toBeVisible();
    await page.keyboard.press('ArrowRight');
    await expect(menu(page)).toBeVisible();
  }

  test('Probar otra fuente passes to the second Source, says so, and the Channel opens on it next time', async ({ page }) => {
    const sources = await start(page);
    await tuneAtacama(page);
    expect(sources.count(FIRST)).toBeGreaterThan(0);
    expect(sources.count(SECOND)).toBe(0);

    await openOptions(page);
    await expect(menu(page).getByRole('menuitem')).toHaveText(['Agregar a Favoritos', 'Ocultar canal', 'Probar otra fuente (2 de 3)']);
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');

    await expect(selector(page)).toHaveCount(0);
    await expect(notice(page)).toHaveText('Fuente 2 de 3');
    await expect(banner(page)).toContainText(atacama.name);
    await expect(banner(page)).toContainText('En vivo', { timeout: 20_000 });
    expect(sources.count(SECOND)).toBeGreaterThan(0);
    await expect.poll(() => storedValue(page, 'sources')).toEqual([[expect.stringContaining(atacama.key), SECOND]]);

    // Zapping away and back tunes it again, straight to the second Source.
    await page.keyboard.press('PageUp');
    await expect(page.getByTestId('banner-number')).toHaveText(String(atacama.number + 1).padStart(3, '0'));
    sources.reset();
    await page.keyboard.press('PageDown');
    await expect(page.getByTestId('banner-number')).toHaveText(String(atacama.number).padStart(3, '0'));
    await expect(banner(page)).toContainText('En vivo', { timeout: 20_000 });
    expect(sources.count(FIRST)).toBe(0);
    expect(sources.count(SECOND)).toBeGreaterThan(0);

    // And the option goes on from there: the third, then back to the first.
    await openOptions(page);
    await expect(menu(page).getByRole('menuitem').last()).toHaveText('Probar otra fuente (3 de 3)');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(notice(page)).toHaveText('Fuente 3 de 3');
    await expect(banner(page)).toContainText('En vivo', { timeout: 20_000 });
    expect(sources.count(THIRD)).toBeGreaterThan(0);

    await openOptions(page);
    await expect(menu(page).getByRole('menuitem').last()).toHaveText('Probar otra fuente (1 de 3)');
  });

  test('a Channel with one Source does not offer it', async ({ page }) => {
    await start(page);

    await openOptions(page);

    await expect(menu(page).getByRole('menuitem')).toHaveText(['Agregar a Favoritos', 'Ocultar canal']);
  });

  test('a Channel that is not on screen does not offer it, even with several Sources', async ({ page }) => {
    await start(page);
    await tuneAtacama(page);

    await page.keyboard.press('Enter');
    await page.keyboard.press('ArrowDown');
    await expect(row(page, atacama.name)).not.toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('ArrowRight');

    await expect(menu(page).getByRole('menuitem')).toHaveText(['Agregar a Favoritos', 'Ocultar canal']);
  });

  test('in Favoritos, the Favorito on screen offers it too', async ({ page }) => {
    await start(page);
    await tuneAtacama(page);
    await openOptions(page);
    await page.keyboard.press('Enter'); // Agregar a Favoritos.
    await expect(notice(page)).toHaveText('★ Agregado a Favoritos');
    await page.keyboard.press('ArrowLeft'); // Closes the menu.
    await page.keyboard.press('ArrowLeft'); // Grupos.
    await page.keyboard.press('ArrowUp'); // Favoritos.
    await page.keyboard.press('ArrowRight'); // Its Channels.
    await expect(row(page, atacama.name)).toBeVisible();

    await page.keyboard.press('ArrowRight');

    await expect(menu(page).getByRole('menuitem')).toHaveText(['Quitar de Favoritos', 'Probar otra fuente (2 de 3)']);
  });
});

test.describe('on a computer with a mouse', () => {
  /** Two moves: the first only arrives, the second is a movement. Over the video, beside the Selector. */
  async function moveMouse(page: Page) {
    await page.mouse.move(1500, 300);
    await page.mouse.move(1520, 320);
  }

  test('a right click on the Channel on screen offers Probar otra fuente, and choosing it closes the Selector', async ({ page }) => {
    const sources = await watchSources(page);
    await page.goto('/');
    await expect(banner(page)).toContainText('24 horas');
    await tuneAtacama(page);

    await moveMouse(page);
    await page.getByRole('button', { name: 'Canales' }).click();
    await expect(selector(page)).toBeVisible();
    await row(page, atacama.name).click({ button: 'right' });
    await expect(menu(page).getByRole('menuitem')).toHaveText(['Agregar a Favoritos', 'Ocultar canal', 'Probar otra fuente (2 de 3)']);
    await menu(page).getByRole('menuitem', { name: 'Probar otra fuente (2 de 3)' }).click();

    await expect(selector(page)).toHaveCount(0);
    await expect(notice(page)).toHaveText('Fuente 2 de 3');
    await expect(banner(page)).toContainText('En vivo', { timeout: 20_000 });
    expect(sources.count(SECOND)).toBeGreaterThan(0);
    await expect.poll(() => storedValue(page, 'sources')).toEqual([[expect.stringContaining(atacama.key), SECOND]]);
  });

  test('another row of the Selector does not offer it', async ({ page }) => {
    await watchSources(page);
    await page.goto('/');
    await expect(banner(page)).toContainText('24 horas');
    await tuneAtacama(page);

    await moveMouse(page);
    await page.getByRole('button', { name: 'Canales' }).click();
    await row(page, neighbor.name).click({ button: 'right' });

    await expect(menu(page).getByRole('menuitem')).toHaveText(['Agregar a Favoritos', 'Ocultar canal']);
  });
});
