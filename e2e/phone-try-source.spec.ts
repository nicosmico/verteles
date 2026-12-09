import { expect, test, type Locator, type Page } from '@playwright/test';
import { chileChannels, fakePlayback, playStreams, serveLista, serveLogos, storedValue } from './support';

// Probar otra fuente on a phone (docs/tickets/fase-5/10-probar-otra-fuente.md): the hold on a row opens its Opciones
// del canal in a sheet. Every Source "plays" (the specs follow which one is tuned, not what WebKit can decode), and
// where the Source the Channel opened on shows is read from the option itself: «(3 de 3)» means it plays the second.
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

const banner = (page: Page) => page.getByRole('region', { name: 'Canal actual' });
const list = (page: Page) => page.getByRole('listbox', { name: 'Lista de canales' });
const row = (page: Page, name: string) => list(page).getByRole('option').filter({ hasText: name });
const sheet = (page: Page) => page.getByRole('dialog');
const notice = (page: Page) => page.getByTestId('favorite-pill');

// Atacama TV has three Sources.
const atacama = chileChannels().find((channel) => channel.name === 'Atacama TV')!;
const neighbor = chileChannels()[chileChannels().indexOf(atacama) + 1]!;

/** A finger held on a row: the touch events the row listens for, which any engine can be sent. */
async function hold(target: Locator) {
  const row = target.locator('> div').first();
  const box = (await row.boundingBox())!;
  const init = { pointerType: 'touch', pointerId: 7, isPrimary: true, clientX: box.x + 120, clientY: box.y + box.height / 2 };
  await row.dispatchEvent('pointerdown', init);
  await row.page().waitForTimeout(700);
  await row.dispatchEvent('pointerup', init);
}

async function tuneAtacama(page: Page) {
  for (const digit of String(atacama.number)) await page.keyboard.press(digit);
  await expect(page.getByTestId('banner-number')).toHaveText(String(atacama.number).padStart(3, '0'));
  await expect(banner(page)).toContainText('En vivo');
}

test.beforeEach(async ({ page }) => {
  await serveLista(page);
  await serveLogos(page);
  await fakePlayback(page);
  await playStreams(page);
  await page.goto('/');
  await expect(banner(page).getByRole('heading', { level: 1 })).toHaveText('24 horas');
});

test('holding the Channel on screen offers Probar otra fuente; it passes to the second Source and the Channel opens on it next time', async ({ page }) => {
  await tuneAtacama(page);
  await hold(row(page, atacama.name));
  await expect(sheet(page).getByRole('button')).toHaveText(['Agregar a Favoritos', 'Ocultar canal', 'Probar otra fuente (2 de 3)']);

  await sheet(page).getByRole('button', { name: /Probar otra fuente/ }).tap();

  await expect(sheet(page)).toHaveCount(0);
  await expect(notice(page)).toHaveText('Fuente 2 de 3');
  await expect(banner(page)).toContainText('En vivo');
  await expect.poll(() => storedValue(page, 'sources')).toEqual([[expect.stringContaining(atacama.key), atacama.sources[1]]]);

  // Away and back (▲ ▼ under the video): it opens on the second Source, so the next one is the third.
  await page.getByRole('button', { name: 'Canal siguiente' }).tap();
  await expect(page.getByTestId('banner-number')).toHaveText(String(atacama.number + 1).padStart(3, '0'));
  await page.getByRole('button', { name: 'Canal anterior' }).tap();
  await expect(page.getByTestId('banner-number')).toHaveText(String(atacama.number).padStart(3, '0'));
  await expect(banner(page)).toContainText('En vivo');
  await hold(row(page, atacama.name));
  await expect(sheet(page).getByRole('button', { name: /Probar otra fuente/ })).toHaveText('Probar otra fuente (3 de 3)');
});

test('a Channel with one Source, and a Channel that is not on screen, do not offer it', async ({ page }) => {
  // 24 horas is on screen and has one Source.
  await hold(row(page, '24 horas'));
  await expect(sheet(page).getByRole('button')).toHaveText(['Agregar a Favoritos', 'Ocultar canal']);
  await page.touchscreen.tap(195, 40);
  await expect(sheet(page)).toHaveCount(0);

  await tuneAtacama(page);
  await hold(row(page, neighbor.name));
  await expect(sheet(page).getByRole('button')).toHaveText(['Agregar a Favoritos', 'Ocultar canal']);
});
