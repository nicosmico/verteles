import { readFileSync } from 'node:fs';
import { expect, type Locator, type Page } from '@playwright/test';
import { importPlaylist } from '../src/domain/playlist/importPlaylist';

/**
 * A Lista de Chile with 106 Channels and 188 Sources (the Alplox download of 26-11-2026, which has the `[CL]` names
 * Verteles Chile also has): what most specs serve at Verteles Chile's URL. `chileM3u` is a small file in the format of
 * the real `chile.m3u` (`tvg-chno`, `verteles-cors`), for the specs about the Lista itself.
 */
export const fixture = readFileSync('src/domain/playlist/fixtures/alplox-2026-11-26.m3u', 'utf8');
export const chileM3u = readFileSync('e2e/fixtures/chile.m3u', 'utf8');
/** Where Verteles Chile is downloaded from, and where the Lista de Chile of v0.4.x came from (Alplox). */
export const CHILE = 'https://nicosmico.github.io/verteles/chile/chile.m3u';
export const LEGACY_CHILE = 'https://raw.githubusercontent.com/Alplox/json-teles/refs/heads/main/channels.m3u';
export const LISTA = /nicosmico\.github\.io\/verteles\/chile\/chile\.m3u/;
export const LEGACY_LISTA = /raw\.githubusercontent\.com\/Alplox/;
const STREAM = /\.m3u8|\/live\/|\/hls\//;
const SEGMENT = /\/(init\.mp4|seg\d+\.m4s)$/;
const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');

/** Serves Verteles Chile's URL; `text` is another Lista to serve in its place (default: the 106-Channel fixture). */
export const serveLista = (page: Page, delayMs = 0, text = fixture) =>
  page.route(LISTA, async (route) => {
    if (delayMs) await new Promise((resolve) => setTimeout(resolve, delayMs));
    await route.fulfill({ body: text, headers: { 'access-control-allow-origin': '*' } });
  });

export const listaOffline = (page: Page) => page.route(LISTA, (route) => route.abort('internetdisconnected'));

/** Logos load as a 1×1 PNG, so tests never reach the network. */
export const serveLogos = (page: Page) =>
  page.route(/\.(png|jpe?g|webp|svg)(\?|$)|graph\.facebook\.com|picture/, (route) =>
    route.fulfill({ body: PIXEL, contentType: 'image/png', headers: { 'access-control-allow-origin': '*' } }),
  );

/** Every Source fails: each Channel ends as "Canal no disponible". */
export const failStreams = (page: Page) => page.route(STREAM, (route) => route.fulfill({ status: 404 }));

/**
 * Every Source plays a 4-second VP9 stream (e2e/fixtures/stream): the test
 * browser cannot decode the H.264 of real Channels.
 */
export async function playStreams(page: Page) {
  const headers = { 'access-control-allow-origin': '*' };
  await page.route(STREAM, (route) =>
    route.fulfill({ path: 'e2e/fixtures/stream/index.m3u8', contentType: 'application/vnd.apple.mpegurl', headers }),
  );
  // Registered last so it wins: segment URLs can also match STREAM.
  await page.route(SEGMENT, (route) =>
    route.fulfill({ path: `e2e/fixtures/stream/${SEGMENT.exec(new URL(route.request().url()).pathname)![1]}`, headers }),
  );
}

/** Reads the persisted last Channel straight from IndexedDB, to wait for the write before reloading. */
export const storedLastChannel = (page: Page) => storedValue(page, 'lastChannel');

/** Reads a value the app persisted, straight from IndexedDB. */
export function storedValue(page: Page, key: string) {
  return page.evaluate(
    (storageKey) =>
      new Promise<unknown>((resolve, reject) => {
        const open = indexedDB.open('verteles');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const get = open.result.transaction('kv').objectStore('kv').get(storageKey);
          get.onsuccess = () => {
            open.result.close();
            resolve(get.result);
          };
          get.onerror = () => reject(get.error);
        };
      }),
    key,
  );
}

/** A finger drag from (x, y) by (0, dy): the browser sees real touch events, as on a phone. */
export async function swipe(page: Page, from: { x: number; y: number }, dy: number) {
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', y: number) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: from.x, y }] });
  await touch('touchStart', from.y);
  for (const step of [0.25, 0.5, 0.75, 1]) await touch('touchMove', from.y + dy * step);
  await touch('touchEnd', from.y + dy);
}

/**
 * Call before a reload, then `await listaLoaded(page)` after it. The tuned Channel shows from the saved
 * last Channel before the Lista is in, and OK / the Selector do nothing until it is: a key pressed on
 * that heading alone is lost on a slow device. The app saves its Listas (`playlists`) in the same step
 * that hands the loaded Lista to the screen, so that write marks the moment the Selector can open.
 */
export const watchListaLoads = (page: Page) =>
  page.addInitScript(() => {
    const loads = { count: 0 };
    (window as unknown as { __listaLoads: typeof loads }).__listaLoads = loads;
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (this: IDBObjectStore, value: unknown, key?: IDBValidKey) {
      if (key === 'playlists') loads.count++;
      return put.call(this, value, key);
    };
  });

export const listaLoaded = (page: Page) =>
  page.waitForFunction(() => ((window as unknown as { __listaLoads?: { count: number } }).__listaLoads?.count ?? 0) > 0);

export interface ListFillOptions {
  /**
   * How the list is scrolled:
   * - `native`: the browser scrolls it (phone, and the Selector with a mouse): `scrollTop`, which fires the
   *   same scroll events a finger or the wheel does, in every engine.
   * - `keys`: the TV: ▼ presses (the list must already hold the focus, on its first row).
   * - `wheel`: a pointer over a list the app scrolls itself (the catalog and Canales ocultos with a mouse).
   */
  mode: 'native' | 'keys' | 'wheel';
  /** Items in the list: `keys` and `wheel` need it to know how far "the end" is. */
  count?: number;
  /** The row height in CSS px; measured from the first rendered row when omitted. */
  rowHeight?: number;
  /** What the last row must show once the end is reached (the last item is reachable). */
  lastItem?: string | RegExp;
}

/** What is on screen of a list, as a message: empty when its rows fill the visible box without a gap. */
function fillProblem(list: HTMLElement, rowHeight: number | undefined): string {
  const box = list.getBoundingClientRect();
  const top = Math.max(box.top, 0);
  const bottom = Math.min(box.bottom, window.innerHeight);
  const TOLERANCE = 2; // sub-pixel layout and a scaled stage
  const rows = [...list.querySelectorAll(':scope > div > [role="option"]')]
    .map((row) => row.getBoundingClientRect())
    .filter((rect) => rect.bottom > top + TOLERANCE && rect.top < bottom - TOLERANCE)
    .sort((a, b) => a.top - b.top);
  if (bottom - top < 1) return 'the list has no visible box';
  if (rows.length === 0) return `no rows are drawn in the visible box (${Math.round(top)}..${Math.round(bottom)})`;
  const height = rowHeight ?? rows[0]!.height;
  const problems: string[] = [];
  const first = rows[0]!;
  const last = rows[rows.length - 1]!;
  if (first.top > top + TOLERANCE) problems.push(`empty band of ${Math.round(first.top - top)} px at the top (${((first.top - top) / height).toFixed(1)} rows)`);
  if (last.bottom < bottom - TOLERANCE) problems.push(`empty band of ${Math.round(bottom - last.bottom)} px at the bottom (${((bottom - last.bottom) / height).toFixed(1)} rows)`);
  for (let i = 1; i < rows.length; i++) {
    const gap = rows[i]!.top - rows[i - 1]!.bottom;
    if (gap > TOLERANCE) problems.push(`empty band of ${Math.round(gap)} px between two rows`);
  }
  return problems.length ? `${problems.join('; ')} [${rows.length} rows visible, box ${Math.round(top)}..${Math.round(bottom)}]` : '';
}

/**
 * Scrolls a virtualized list to its start, middle and end (and, when the browser scrolls it, a sweep
 * between them) and, at every stop, asserts that the rows drawn cover the whole visible box: no empty band,
 * the first and last visible rows touch the edges. At the end the last item must be there. A list that
 * only draws one or two rows after a scroll, as on Safari, fails here.
 */
export async function expectListFills(page: Page, list: Locator, options: ListFillOptions) {
  const filled = async (label: string) => {
    await expect
      .poll(() => list.evaluate(fillProblem, options.rowHeight), { message: `${label}: the rows must fill the list`, timeout: 5000 })
      .toBe('');
  };
  const lastRow = list.locator(':scope > div > [role="option"]').last();
  const firstRow = list.locator(':scope > div > [role="option"]').first();
  const startText = (await firstRow.textContent())?.replace(/\s+/g, ' ').trim();
  const reachedEnd = async () => {
    // A list that ignores the scroll (no wheel handler, say) would still look full: it must have moved.
    await expect(firstRow, 'the list moved when it was scrolled').not.toHaveText(startText ?? '');
    if (options.lastItem !== undefined) await expect(lastRow, 'the last item is reachable').toContainText(options.lastItem);
  };

  await expect(list.locator(':scope > div > [role="option"]').first()).toBeVisible();
  await filled('at the start');

  if (options.mode === 'native') {
    const { scrollHeight, clientHeight } = await list.evaluate((el) => ({ scrollHeight: el.scrollHeight, clientHeight: el.clientHeight }));
    const max = scrollHeight - clientHeight;
    // A native list must be bounded to the screen, so it scrolls itself; one as tall as all its rows never scrolls
    // and only draws the first few of them.
    // On screen (CSS px): `clientHeight` is in canvas px, which a phone draws scaled down.
    const onScreen = (await list.boundingBox())!.height;
    expect(onScreen, `the list is ${Math.round(onScreen)} px tall (${scrollHeight} px of rows): it must be bounded to the screen so that it scrolls`).toBeLessThanOrEqual(
      page.viewportSize()?.height ?? Infinity,
    );
    expect(max, 'the fixture needs more rows than fit the list').toBeGreaterThan(clientHeight);
    const stride = Math.max(clientHeight * 0.9, max / 12);
    const stops: [string, number][] = [];
    for (let at = stride; at < max; at += stride) stops.push([`scrolled to ${Math.round(at)} of ${Math.round(max)} px`, at]);
    const middle = Math.round(max / 2);
    stops.push([`in the middle (${middle} px)`, middle], ['at the end', max]);
    stops.sort((a, b) => a[1] - b[1]);
    for (const [label, top] of stops) {
      await list.evaluate((el, value) => (el.scrollTop = value), top);
      await filled(label);
    }
    // A jump back from the end to the start, as the scroll bar or a tap on the status bar does.
    await reachedEnd();
    await list.evaluate((el) => (el.scrollTop = 0));
    await filled('back at the start');
    await list.evaluate((el) => (el.scrollTop = el.scrollHeight));
    await filled('jumped to the end');
    await reachedEnd();
    return;
  }

  const count = options.count;
  if (!count) throw new Error('expectListFills: `count` is needed for keys and wheel');
  const scrollRows = async (rows: number) => {
    if (options.mode === 'keys') for (let i = 0; i < rows; i++) await page.keyboard.press('ArrowDown');
    else await page.mouse.wheel(0, rows * 50); // A wheel pixel is 1/50 of a row.
  };
  if (options.mode === 'wheel') {
    const box = (await list.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  }
  const middle = Math.floor((count - 1) / 2);
  await scrollRows(middle);
  await filled('in the middle');
  // The wheel goes past the last item on purpose: the end must hold still, not run out of rows.
  await scrollRows(count - 1 - middle + (options.mode === 'wheel' ? 3 : 0));
  await filled('at the end');
  await reachedEnd();
}

/** The Lista de Chile's Channels as the app imports them, in order. */
export const chileChannels = () => importPlaylist(fixture, { country: 'CL' });

/** Writes a value straight into IndexedDB, as the app would have saved it; reload to make the app read it. */
export function seedValue(page: Page, key: string, value: unknown) {
  return page.evaluate(
    ([storageKey, stored]) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('verteles');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction('kv', 'readwrite');
          tx.objectStore('kv').put(stored, storageKey as string);
          tx.oncomplete = () => {
            open.result.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
    [key, value] as const,
  );
}

/**
 * Hides every Channel of the Lista de Chile but the first few (a long Canales ocultos list), then reloads.
 * Returns the hidden ones, in order.
 */
export async function hideMostChileChannels(page: Page, keep = 3) {
  const hidden = chileChannels().slice(keep);
  await seedValue(
    page,
    `hidden:${CHILE}`,
    hidden.map((channel) => channel.key),
  );
  await page.reload();
  return hidden;
}

/** A pattern for a name, ignoring case (rows may show it in capitals). */
export const named = (name: string) => new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');

/**
 * Every Source "plays": the player's `play()` is answered with the `playing` event and what a media element reports
 * otherwise (error, stall) is dropped. For specs that follow *which* Source is tuned and not what the browser can
 * decode: WebKit cannot play the VP9 stream of the fixtures. Call it before `page.goto`.
 */
export async function fakePlayback(page: Page) {
  await page.addInitScript(() => {
    HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
      setTimeout(() => this.dispatchEvent(new Event('playing')), 0);
      return Promise.resolve();
    };
    for (const type of ['error', 'waiting', 'stalled', 'emptied', 'abort']) {
      window.addEventListener(type, (event) => event.target instanceof HTMLMediaElement && event.stopImmediatePropagation(), true);
    }
  });
}
