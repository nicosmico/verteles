import { expect, test, type Page } from '@playwright/test';
import { failStreams, playStreams, serveLista, serveLogos, storedLastChannel } from './support';

// Ver TV: opening the app is watching TV (docs/specs/fase-1-ver-tv.md).
const banner = (page: Page) => page.getByRole('region', { name: 'Canal actual' });
const channel = (page: Page) => banner(page).getByRole('heading', { level: 1 });

test.beforeEach(async ({ page }) => {
  await serveLista(page);
  await serveLogos(page);
});

test('the app opens on Channel 1 with its Banner: number, name, Grupo and state', async ({ page }) => {
  await playStreams(page);
  await page.goto('/');

  await expect(channel(page)).toHaveText('24 horas');
  await expect(page.getByTestId('banner-number')).toHaveText('001');
  await expect(banner(page)).toContainText('Noticias');
  await expect(banner(page)).toContainText('En vivo');
});

test('CH+ and CH− change the Banner at once, wrapping around the Lista', async ({ page }) => {
  await failStreams(page);
  await page.goto('/');
  await expect(channel(page)).toHaveText('24 horas');
  await expect(page.getByTestId('banner-number')).toHaveText('001');

  await page.keyboard.press('PageUp');
  await expect(channel(page)).toHaveText('Radio ADN');
  await expect(page.getByTestId('banner-number')).toHaveText('002');
  await expect(banner(page)).toContainText('Música');

  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('PageDown');
  await expect(channel(page)).toHaveText('Canal 13 (Señal de Pruebas)');
  await expect(page.getByTestId('banner-number')).toHaveText('106');
});

test('the Banner hides 4 seconds after the Channel plays, and Zapping shows it again', async ({ page }) => {
  await page.clock.install();
  await playStreams(page);
  await page.goto('/');
  await expect(banner(page)).toContainText('En vivo');

  await page.clock.runFor(3000);
  await expect(banner(page)).toBeVisible();
  await page.clock.runFor(1500);
  await expect(banner(page)).toBeHidden();

  await page.keyboard.press('PageUp');
  await expect(banner(page)).toBeVisible();
});

test('while connecting, the Banner says so and names the Source being tried', async ({ page }) => {
  // Streams never answer: the Channel stays connecting.
  await page.route(/\.m3u8|\/live\/|\/hls\//, () => {});
  await page.goto('/');
  await expect(banner(page)).toContainText('Conectando…');
  await page.keyboard.press('PageUp');
  await page.keyboard.press('PageUp'); // Channel 3 has two Sources.

  await expect(banner(page)).toContainText('Conectando (1/2)');
});

test('the Banner keeps its size and the strip stays put from connecting to playing, so it never jumps', async ({ page }) => {
  await playStreams(page);
  // Channel 3 has two Sources: the count shows in the status, not under the name.
  await page.goto('/');
  await expect(banner(page)).toBeVisible();
  await page.keyboard.press('PageUp');
  await page.keyboard.press('PageUp');
  await expect(page.getByTestId('banner-number')).toHaveText('003');
  await expect(banner(page)).toContainText('Conectando (1/2)');
  const measure = async () => ({
    banner: await banner(page).boundingBox(),
    number: await page.getByTestId('banner-number').boundingBox(),
    group: await page.getByTestId('banner-group').boundingBox(),
    name: await banner(page).getByRole('heading', { level: 1 }).boundingBox(),
  });
  const connecting = await measure();
  await expect(banner(page)).toContainText('En vivo', { timeout: 15_000 });
  const playing = await measure();
  expect(playing).toEqual(connecting);
});

test('an unavailable Channel keeps its Banner and says so in a card; the viewer can still zap', async ({ page }) => {
  await page.clock.install();
  await failStreams(page);
  await page.goto('/');

  await expect(page.getByRole('heading', { name: 'Canal no disponible' })).toBeVisible();
  await expect(page.getByText('Probamos su fuente y no respondió.')).toBeVisible();
  await page.clock.runFor(10_000);
  await expect(banner(page)).toBeVisible();

  await page.keyboard.press('PageUp');
  await expect(channel(page)).toHaveText('Radio ADN');
  await expect(page.getByTestId('banner-number')).toHaveText('002');
});

test('the app reopens on the last Channel tuned', async ({ page }) => {
  await failStreams(page);
  await page.goto('/');
  await expect(channel(page)).toHaveText('24 horas');
  await expect(page.getByTestId('banner-number')).toHaveText('001');
  await page.keyboard.press('PageUp');
  await expect(channel(page)).toHaveText('Radio ADN');
  await expect(page.getByTestId('banner-number')).toHaveText('002');
  await expect.poll(() => storedLastChannel(page)).toMatchObject({ key: 'radio adn [cl]' });

  await page.reload();

  await expect(channel(page)).toHaveText('Radio ADN');
  await expect(page.getByTestId('banner-number')).toHaveText('002');
});

test('reopening tunes the last Channel before the saved Lista is read, and Zapping continues from it', async ({ page }) => {
  await failStreams(page);
  await page.goto('/');
  await expect(channel(page)).toHaveText('24 horas');
  await expect(page.getByTestId('banner-number')).toHaveText('001');
  await page.keyboard.press('PageUp');
  await expect(channel(page)).toHaveText('Radio ADN');
  await expect(page.getByTestId('banner-number')).toHaveText('002');
  await expect.poll(() => storedLastChannel(page)).toMatchObject({ key: 'radio adn [cl]' });

  // On the next launch, reading the saved Lista takes 3 s.
  await page.addInitScript(() => {
    const get = IDBObjectStore.prototype.get;
    IDBObjectStore.prototype.get = function (this: IDBObjectStore, key: IDBValidKey | IDBKeyRange) {
      const request = get.call(this, key);
      if (typeof key !== 'string' || !key.startsWith('playlist:')) return request;
      let handler: ((event: Event) => void) | null = null;
      request.addEventListener('success', (event) => setTimeout(() => handler?.call(request, event), 3000));
      Object.defineProperty(request, 'onsuccess', { set: (next) => (handler = next), get: () => handler });
      return request;
    };
  });
  await page.reload();

  await expect(channel(page)).toHaveText('Radio ADN', { timeout: 1500 });
  await expect(page.getByTestId('banner-number')).toHaveText('002');
  // Once the Lista arrives, Zapping goes on from Channel 2.
  await page.waitForTimeout(3000);
  await page.keyboard.press('PageUp');
  await expect(channel(page)).toHaveText('AGRICULTURA TV');
  await expect(page.getByTestId('banner-number')).toHaveText('003');
});

test('a slow startup never overrides a Channel the viewer already chose', async ({ page }) => {
  await failStreams(page);
  // The saved Lista loads at once, but looking up the last Channel takes 1.5 s.
  await page.addInitScript(() => {
    const get = IDBObjectStore.prototype.get;
    IDBObjectStore.prototype.get = function (this: IDBObjectStore, key: IDBValidKey | IDBKeyRange) {
      const request = get.call(this, key);
      if (key !== 'lastChannel') return request;
      let handler: ((event: Event) => void) | null = null;
      request.addEventListener('success', (event) => setTimeout(() => handler?.call(request, event), 1500));
      Object.defineProperty(request, 'onsuccess', { set: (next) => (handler = next), get: () => handler });
      return request;
    };
  });
  await page.goto('/');
  await expect(page.getByTestId('tv')).toBeVisible();
  await expect(channel(page)).toHaveCount(0);

  await page.keyboard.press('PageUp');
  await expect(channel(page)).toHaveText('Radio ADN');
  await expect(page.getByTestId('banner-number')).toHaveText('002');
  await page.waitForTimeout(2000); // The delayed lookup finishes in here.

  await expect(channel(page)).toHaveText('Radio ADN');
  await expect(page.getByTestId('banner-number')).toHaveText('002');
});

test('the first Back asks to press it again; the pill shows the key', async ({ page }) => {
  await failStreams(page);
  await page.goto('/');
  await expect(channel(page)).toBeVisible();

  await page.keyboard.press('Escape');

  await expect(page.getByRole('status')).toHaveText('Back Presiona otra vez para salir');
});

test('the blue key (F4 or ?) opens and closes Diagnóstico over Ver TV; Back also closes it', async ({ page }) => {
  await failStreams(page);
  await page.goto('/');
  await expect(channel(page)).toBeVisible();

  await page.keyboard.press('F4');
  await expect(page.getByRole('heading', { name: 'Diagnóstico' })).toBeVisible();
  await page.keyboard.press('F4');
  await expect(page.getByRole('heading', { name: 'Diagnóstico' })).toHaveCount(0);

  await page.keyboard.press('?');
  await expect(page.getByRole('heading', { name: 'Diagnóstico' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: 'Diagnóstico' })).toHaveCount(0);
  // Back closed Diagnóstico instead of asking to exit.
  await expect(page.getByRole('status')).toHaveText('');
});

test('the spike screens are gone: the color keys no longer switch screens', async ({ page }) => {
  await failStreams(page);
  await page.goto('/');
  await expect(channel(page)).toBeVisible();

  await page.keyboard.press('F2');
  await page.keyboard.press('F3');

  await expect(page.getByRole('heading', { name: 'Reproducción' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Lista 2000' })).toHaveCount(0);
  await expect(channel(page)).toBeVisible();
});

test('Reintentar on Canal no disponible tunes the Channel again: a click when a pointer is used', async ({ page }) => {
  await failStreams(page);
  await page.goto('/');
  await expect(page.getByText('Canal no disponible')).toBeVisible();
  await page.mouse.move(400, 300);
  await page.mouse.move(420, 320);

  await playStreams(page); // The network is back.
  await page.getByRole('button', { name: 'Reintentar' }).click();

  await expect(banner(page)).toContainText('En vivo', { timeout: 15_000 });
  await expect(page.getByText('Canal no disponible')).toHaveCount(0);
});

test('with the remote, Reintentar is focused: OK presses it instead of opening the Selector', async ({ page }) => {
  await failStreams(page);
  await page.goto('/');
  await expect(page.getByText('Canal no disponible')).toBeVisible();
  await expect(page.getByTestId('tv')).toHaveAttribute('data-input', 'remote');
  await expect(page.getByRole('button', { name: 'Reintentar' })).toHaveCount(0);
  await expect(page.getByText('Reintentar').first()).toBeVisible();

  await playStreams(page);
  await page.keyboard.press('Enter');

  await expect(banner(page)).toContainText('En vivo', { timeout: 15_000 });
  await expect(page.getByRole('navigation', { name: 'Selector de canales' })).toHaveCount(0);
});

test('with the remote on Canal no disponible, CH± still changes Channel', async ({ page }) => {
  await failStreams(page);
  await page.goto('/');
  await expect(page.getByText('Canal no disponible')).toBeVisible();

  await page.keyboard.press('PageUp');
  await expect(page.getByTestId('banner-number')).toHaveText('002');
});
