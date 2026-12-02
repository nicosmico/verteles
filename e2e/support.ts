import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';

/** The Lista de Chile as downloaded on 26-11-2026: 106 Channels, 188 Sources. */
export const fixture = readFileSync('src/domain/playlist/fixtures/alplox-2026-11-26.m3u', 'utf8');
export const LISTA = /raw\.githubusercontent\.com/;
const STREAM = /\.m3u8|\/live\/|\/hls\//;
const SEGMENT = /\/(init\.mp4|seg\d+\.m4s)$/;
const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');

export const serveLista = (page: Page, delayMs = 0) =>
  page.route(LISTA, async (route) => {
    if (delayMs) await new Promise((resolve) => setTimeout(resolve, delayMs));
    await route.fulfill({ body: fixture, headers: { 'access-control-allow-origin': '*' } });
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
