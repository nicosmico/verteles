import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { expect, test, type Page } from '@playwright/test';

const tizenIndex = pathToFileURL(`${process.cwd()}/dist-tizen/index.html`).href;

// Keep these tests offline: the Lista de Chile comes from the fixture, every other request fails.
const fixture = readFileSync('src/domain/playlist/fixtures/alplox-2026-11-26.m3u', 'utf8');
test.beforeEach(async ({ page }) => {
  // An AVPlay that always plays: on "Canal no disponible" OK retries instead of opening the Selector. Tests may replace it.
  await page.addInitScript(() => {
    let listener: { oncurrentplaytime?: (ms: number) => void } = {};
    Object.assign(window, {
      webapis: {
        avplay: {
          open: () => {},
          close: () => {},
          stop: () => {},
          setDisplayRect: () => {},
          setDisplayMethod: () => {},
          setListener: (next: typeof listener) => (listener = next),
          prepareAsync: (onSuccess: () => void) => setTimeout(onSuccess, 10),
          play: () => setTimeout(() => listener.oncurrentplaytime?.(1), 10),
        },
      },
    });
  });
  await page.route(/^https?:\/\//, (route) =>
    /raw\.githubusercontent\.com/.test(route.request().url())
      ? route.fulfill({ body: fixture, headers: { 'access-control-allow-origin': '*' } })
      : route.fulfill({ status: 503 }),
  );
});

/** A press and release of a remote key. Samsung remotes only report keyCode, which KeyboardEvent's constructor cannot set. */
const pressKeyCode = (page: Page, keyCode: number) =>
  page.evaluate((code) => {
    for (const type of ['keydown', 'keyup']) {
      const event = new KeyboardEvent(type, { bubbles: true });
      Object.defineProperty(event, 'keyCode', { value: code });
      window.dispatchEvent(event);
    }
  }, keyCode);
const BLUE = 406;
const channel = (page: Page) => page.getByRole('region', { name: 'Canal actual' }).getByRole('heading', { level: 1 });

test('the Tizen build boots from local files into Ver TV, and the blue key opens Diagnóstico', async ({ page }) => {
  await page.goto(tizenIndex);
  await expect(channel(page)).toHaveText('24 horas');
  await expect(page.getByTestId('banner-number')).toHaveText('001');

  await pressKeyCode(page, BLUE);

  await expect(page.getByRole('heading', { name: 'Diagnóstico' })).toBeVisible();
  await expect(page.getByRole('row', { name: /Plataforma/ })).toContainText('Tizen (Samsung)');
  await expect(page.getByRole('row', { name: /Chromium/ })).toContainText('85.0.4183.93');
});

test("on a TV, Diagnóstico shows the model, firmware and Tizen version reported by Samsung's APIs", async ({ page }) => {
  // Stand-ins for the globals a Samsung TV provides to installed apps.
  await page.addInitScript(() => {
    Object.assign(window, {
      webapis: {
        productinfo: {
          getRealModel: () => 'QN50QEF1AGXZS',
          getFirmware: () => 'T-PTMDEUC-1300.0',
        },
      },
      tizen: {
        systeminfo: {
          getCapability: (key: string) =>
            key === 'http://tizen.org/feature/platform.version' ? '9.0' : undefined,
        },
      },
    });
  });

  await page.goto(tizenIndex);
  await expect(channel(page)).toBeVisible();
  await pressKeyCode(page, BLUE);

  await expect(page.getByRole('row', { name: /Modelo/ })).toContainText('QN50QEF1AGXZS');
  await expect(page.getByRole('row', { name: /Firmware/ })).toContainText('T-PTMDEUC-1300.0');
  // The platform API wins over the user agent, which here claims 6.5.
  await expect(page.getByRole('row', { name: /^Tizen/ })).toContainText('9.0');
});

test('on a TV, the app registers the remote keys, reads Samsung key codes and exits on Back twice', async ({ page }) => {
  await page.addInitScript(() => {
    const calls = { registered: [] as string[], exited: 0 };
    Object.assign(window, {
      __samsung: calls,
      tizen: {
        tvinputdevice: { registerKey: (name: string) => calls.registered.push(name) },
        application: { getCurrentApplication: () => ({ exit: () => calls.exited++ }) },
      },
    });
  });
  const samsung = () => page.evaluate(() => (window as unknown as { __samsung: { registered: string[]; exited: number } }).__samsung);

  await page.goto(tizenIndex);
  await expect(channel(page)).toBeVisible();

  expect((await samsung()).registered).toEqual(
    expect.arrayContaining(['ChannelUp', 'ChannelDown', 'MediaPlayPause', 'ColorF0Red', '0', '9']),
  );

  await pressKeyCode(page, 427);
  await expect(channel(page)).toHaveText('Radio ADN');
  await expect(page.getByTestId('banner-number')).toHaveText('002');

  await pressKeyCode(page, 10009);
  await expect(page.getByRole('status')).toHaveText('Back Presiona otra vez para salir');
  expect((await samsung()).exited).toBe(0);

  await pressKeyCode(page, 10009);
  await expect.poll(async () => (await samsung()).exited).toBe(1);
});

test('on a TV, the Selector has no ★ or close buttons: only the remote drives it', async ({ page }) => {
  await page.goto(tizenIndex);
  await expect(channel(page)).toHaveText('24 horas');
  await expect(page.getByTestId('banner-number')).toHaveText('001');

  await page.keyboard.press('Enter');

  await expect(page.getByRole('navigation', { name: 'Selector de canales' })).toBeVisible();
  await expect(page.getByRole('button')).toHaveCount(0);
  // The legend draws each key as a key cap and points to ▶ for the options of a Channel.
  await expect(page.getByRole('navigation', { name: 'Selector de canales' }).locator('span', { hasText: 'Opciones' })).toBeVisible();
});

test('on a TV, Ver TV shows no controls bar and no buttons, only the key help, even if a pointer moves', async ({ page }) => {
  await page.goto(tizenIndex);

  await expect(channel(page)).toHaveText('24 horas');
  await expect(page.getByTestId('banner-number')).toHaveText('001');
  await expect(page.getByRole('button')).toHaveCount(0);
  await expect(page.getByTestId('controls')).toHaveCount(0);
  await expect(page.getByTestId('key-help')).toContainText('Cambiar canal');

  // An air-mouse remote moves a pointer: the TV stays on the remote.
  await page.mouse.move(400, 300);
  await page.mouse.move(420, 320);
  await expect(page.getByTestId('tv')).toHaveAttribute('data-input', 'remote');
  await expect(page.getByRole('button')).toHaveCount(0);
  await expect(page.getByTestId('key-help')).toContainText('Cambiar canal');
});

test('on a TV, the "Toca para activar el sonido" pill never appears: AVPlay is never muted by a browser', async ({ page }) => {
  await page.goto(tizenIndex);

  await expect(channel(page)).toHaveText('24 horas');
  await expect(page.getByTestId('banner-number')).toHaveText('001');
  await expect(page.getByTestId('sound-pill')).toHaveText('');
  await expect(page.getByText('Toca para activar el sonido')).toHaveCount(0);
});

test('on a TV, OK (Samsung key code 13) opens the Selector de canales on the current Channel', async ({ page }) => {
  await page.goto(tizenIndex);
  await expect(channel(page)).toHaveText('24 horas');
  await expect(page.getByTestId('banner-number')).toHaveText('001');

  await pressKeyCode(page, 13);

  const selector = page.getByRole('navigation', { name: 'Selector de canales' });
  await expect(selector).toBeVisible();
  await expect(selector.getByRole('listbox', { name: 'Canales' }).locator('[aria-selected="true"]')).toContainText('24 horas');
});

test('on a TV, holding OK marks a Favorito and a short OK opens the Selector, using Samsung key-ups', async ({ page }) => {
  await page.goto(tizenIndex);
  await expect(channel(page)).toHaveText('24 horas');
  await expect(page.getByTestId('banner-number')).toHaveText('001');
  const keyEvent = (type: string) =>
    page.evaluate((eventType) => {
      const event = new KeyboardEvent(eventType, { bubbles: true });
      Object.defineProperty(event, 'keyCode', { value: 13 });
      window.dispatchEvent(event);
    }, type);

  await keyEvent('keydown');
  await page.waitForTimeout(400);
  await keyEvent('keydown'); // The remote repeats while the key is held.
  await page.waitForTimeout(600);
  await keyEvent('keyup');

  await expect(page.getByTestId('favorite-pill')).toHaveText('★ Agregado a Favoritos');
  await expect(page.getByRole('navigation', { name: 'Selector de canales' })).toHaveCount(0);

  await pressKeyCode(page, 13);
  await expect(page.getByRole('navigation', { name: 'Selector de canales' })).toBeVisible();
});

test('on a TV, ▶ opens the Opciones del canal and ◀ closes them', async ({ page }) => {
  await page.goto(tizenIndex);
  await expect(channel(page)).toHaveText('24 horas');
  await pressKeyCode(page, 13);
  const selector = page.getByRole('navigation', { name: 'Selector de canales' });
  await expect(selector).toBeVisible();

  await pressKeyCode(page, 39); // Right.
  const menu = selector.getByRole('menu', { name: 'Opciones del canal' });
  await expect(menu.getByRole('menuitem')).toHaveText(['Agregar a Favoritos', 'Ocultar canal', 'Formato de imagen: Original']);

  await pressKeyCode(page, 37); // Left.
  await expect(menu).toHaveCount(0);
  await expect(selector).toBeVisible();
});

test("on a TV, Samsung's number key codes jump to that Channel", async ({ page }) => {
  await page.goto(tizenIndex);
  await expect(channel(page)).toHaveText('24 horas');
  await expect(page.getByTestId('banner-number')).toHaveText('001');

  // 49 and 50 are the digits 1 and 2.
  await pressKeyCode(page, 49);
  await pressKeyCode(page, 50);

  await expect(page.getByTestId('banner-number')).toHaveText('012');
});

test('the Tizen build has no full screen or Ventana flotante buttons', async ({ page }) => {
  await page.goto(tizenIndex);
  await expect(channel(page)).toHaveText('24 horas');

  await page.mouse.move(900, 500);
  await page.mouse.move(960, 540);

  await expect(page.getByRole('button', { name: /Pantalla completa|Ventana flotante/ })).toHaveCount(0);
  await expect(page.getByTestId('controls')).toHaveCount(0);
});

test('on a TV, going Home releases AVPlay and coming back tunes the Channel again until it is live', async ({ page }) => {
  // A stand-in for AVPlay: it reports a first frame shortly after play(), and logs every call.
  await page.addInitScript(() => {
    const calls: string[] = [];
    let listener: { oncurrentplaytime?: (ms: number) => void } = {};
    Object.assign(window, {
      __avplay: calls,
      webapis: {
        avplay: {
          open: (url: string) => calls.push(`open ${url}`),
          close: () => calls.push('close'),
          stop: () => calls.push('stop'),
          setDisplayRect: () => {},
          setDisplayMethod: () => {},
          setListener: (next: typeof listener) => (listener = next),
          prepareAsync: (onSuccess: () => void) => setTimeout(onSuccess, 20),
          play: () => {
            calls.push('play');
            setTimeout(() => listener.oncurrentplaytime?.(1), 20);
          },
        },
      },
    });
  });
  const calls = () => page.evaluate(() => (window as unknown as { __avplay: string[] }).__avplay);
  const setVisibility = (state: 'hidden' | 'visible') =>
    page.evaluate((visibility) => {
      Object.defineProperty(document, 'visibilityState', { value: visibility, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    }, state);

  await page.goto(tizenIndex);
  await expect(channel(page)).toHaveText('24 horas');
  await expect(page.getByText('En vivo')).toBeVisible();
  const opensBefore = (await calls()).filter((call) => call.startsWith('open ')).length;
  expect(opensBefore).toBe(1);

  await setVisibility('hidden');
  const afterHide = await calls();
  expect(afterHide.slice(-2)).toEqual(['stop', 'close']);

  await setVisibility('visible');
  await expect.poll(async () => (await calls()).filter((call) => call.startsWith('open ')).length).toBe(2);
  await expect(page.getByText('En vivo')).toBeVisible();
  expect((await calls()).at(-1)).toBe('play');
});

test('on a TV, AVPlay buffering shows Cargando… and live again once it completes', async ({ page }) => {
  await page.addInitScript(() => {
    let listener: { oncurrentplaytime?: (ms: number) => void } = {};
    let prepares = 0;
    Object.assign(window, {
      __avplayListener: () => listener,
      webapis: {
        avplay: {
          open: () => {},
          close: () => {},
          stop: () => {},
          setDisplayRect: () => {},
          setDisplayMethod: () => {},
          setListener: (next: typeof listener) => (listener = next),
          // Only the first load answers: after the break the Sources stay silent, so Sin señal holds.
          prepareAsync: (onSuccess: () => void) => ++prepares === 1 && setTimeout(onSuccess, 10),
          play: () => setTimeout(() => listener.oncurrentplaytime?.(1), 10),
        },
      },
    });
  });
  type Listener = { onbufferingstart?(): void; onbufferingcomplete?(): void; onerror?(): void };
  const fire = (name: keyof Listener) =>
    page.evaluate((callback) => (window as unknown as { __avplayListener(): Listener }).__avplayListener()[callback]?.(), name);
  const status = page.getByRole('region', { name: 'Canal actual' });

  await page.goto(tizenIndex);
  await expect(status).toContainText('En vivo');

  await fire('onbufferingstart');
  await expect(status).toContainText('Cargando…');
  await fire('onbufferingcomplete');
  await expect(status).toContainText('En vivo');

  await fire('onerror');
  await expect(status).toContainText('Sin señal');
});

test('on a TV, Listas opens Mis Listas and the URL field is a real input with focus, which the TV keyboard fills; typing never zaps', async ({ page }) => {
  const sports = '#EXTM3U\n#EXTINF:-1 tvg-id="d1",Deportes Uno\nhttps://streams.test/d1.m3u8\n';
  await page.route('https://lists.test/**', (route) => route.fulfill({ body: sports, headers: { 'access-control-allow-origin': '*' } }));
  await page.goto(tizenIndex);
  await expect(channel(page)).toHaveText('24 horas');

  const OK = 13;
  const DOWN = 40;
  const UP = 38;
  const LEFT = 37;
  await pressKeyCode(page, OK);
  await pressKeyCode(page, LEFT);
  for (let i = 0; i < 12; i++) await pressKeyCode(page, DOWN);
  await pressKeyCode(page, UP); // clamped on Ajustes, the last entry: Listas is one up
  await pressKeyCode(page, OK);
  const mine = page.getByRole('navigation', { name: 'Mis Listas' });
  await expect(mine).toBeVisible();
  await expect(mine).toContainText('Volver');
  await pressKeyCode(page, DOWN); // Explorar listas
  await pressKeyCode(page, DOWN); // Agregar por URL
  await pressKeyCode(page, OK);

  // The URL field is a real <input> and holds the focus: the TV opens its own keyboard on OK there.
  const form = page.getByRole('navigation', { name: 'Agregar por URL' });
  const url = form.getByLabel('URL', { exact: true });
  await expect(url).toBeFocused();
  await expect(form).toContainText('el televisor abre su propio teclado');
  // Typed (on the TV, by its keyboard): digits go to the field and never jump Channels.
  await page.keyboard.type('https://lists.test/deportes.m3u1');
  await expect(url).toHaveValue('https://lists.test/deportes.m3u1');
  await page.keyboard.press('Backspace');
  await expect(url).toHaveValue('https://lists.test/deportes.m3u');
  await expect(form.getByLabel(/Nombre/)).toHaveValue('Deportes');
  await expect(channel(page)).toHaveText('24 horas');

  // Back (10009) cancels the form; then the form again and Agregar with the remote.
  await pressKeyCode(page, 10009);
  await expect(mine).toBeVisible();
  await pressKeyCode(page, OK);
  await page.keyboard.type('https://lists.test/deportes.m3u');
  await pressKeyCode(page, DOWN);
  await pressKeyCode(page, DOWN);
  await pressKeyCode(page, OK);
  await expect(channel(page)).toHaveText('Deportes Uno');
  await expect(page.getByRole('navigation', { name: 'Selector de canales' }).getByTestId('list-title')).toHaveText('Deportes');
});

test('on a TV, the options of a Channel float outside the Selector panel, over the video: the panel and its rows do not move', async ({ page }) => {
  await page.goto(tizenIndex);
  await expect(channel(page)).toHaveText('24 horas');
  const OK = 13;
  const DOWN = 40;
  const RIGHT = 39;
  await pressKeyCode(page, OK);
  const panel = page.getByRole('navigation', { name: 'Selector de canales' });
  await pressKeyCode(page, DOWN);
  const rows = panel.getByRole('listbox', { name: 'Canales' }).getByRole('option');
  await expect(rows.nth(1)).toHaveAttribute('aria-selected', 'true');
  const boxes = async () => ({ panel: await panel.boundingBox(), rows: await Promise.all([0, 1, 2].map((i) => rows.nth(i).boundingBox())) });
  const before = await boxes();

  await pressKeyCode(page, RIGHT);
  const menu = panel.getByRole('menu', { name: 'Opciones del canal' });
  await expect(menu).toBeVisible();
  await page.screenshot({ path: '/tmp/claude-0/-home-user-verteles/4c77cf80-8534-56d1-914f-c3e73fd2d785/scratchpad/selector-fix/channel-options.png' });

  expect(await boxes()).toEqual(before);
  const box = (await menu.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(before.panel!.x + before.panel!.width);
  expect(box.x + box.width).toBeLessThanOrEqual(1920);
});

test('on a TV, the green key cycles the Formato de imagen through AVPlay, and a Channel tuned later gets its own', async ({ page }) => {
  const GREEN = 404;
  await page.addInitScript(() => {
    const calls: string[] = [];
    let listener: { oncurrentplaytime?: (ms: number) => void } = {};
    Object.assign(window, {
      __avplay: calls,
      webapis: {
        avplay: {
          open: (url: string) => calls.push(`open ${url.split('/').pop()}`),
          close: () => {},
          stop: () => {},
          setDisplayRect: () => {},
          setDisplayMethod: (method: string) => calls.push(method.replace('PLAYER_DISPLAY_MODE_', '')),
          setListener: (next: typeof listener) => (listener = next),
          prepareAsync: (onSuccess: () => void) => setTimeout(onSuccess, 10),
          play: () => setTimeout(() => listener.oncurrentplaytime?.(1), 10),
        },
      },
    });
  });
  const calls = () => page.evaluate(() => (window as unknown as { __avplay: string[] }).__avplay);
  await page.goto(tizenIndex);
  await expect(channel(page)).toHaveText('24 horas');
  await expect.poll(calls).toContain('LETTER_BOX');

  await pressKeyCode(page, GREEN);
  await expect(page.getByTestId('favorite-pill')).toHaveText('Formato: Estirar');
  await expect.poll(calls).toContain('FULL_SCREEN');
  await pressKeyCode(page, GREEN);
  await expect(page.getByTestId('favorite-pill')).toHaveText('Formato: Zoom');
  await expect.poll(calls).toContain('CROPPED_FULL_SCREEN');

  // Another Channel is tuned as Original; coming back to this one brings the Zoom back, before its first frame.
  await pressKeyCode(page, 38);
  await expect(channel(page)).not.toHaveText('24 horas');
  await pressKeyCode(page, 40);
  await expect(channel(page)).toHaveText('24 horas');
  // After each open comes the display method of that Channel: letterbox for the other one, the Zoom for this.
  await expect
    .poll(async () => {
      const all = await calls();
      const opens = all.flatMap((call, at) => (call.startsWith('open') ? [at] : []));
      return opens.map((at) => all.slice(at, at + 2).at(-1));
    })
    .toEqual(['LETTER_BOX', 'LETTER_BOX', 'CROPPED_FULL_SCREEN']);
});
