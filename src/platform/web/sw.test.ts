// Runs the real service worker (src/platform/web/sw.js) in a sandbox with a fake Cache API and a fake network.
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { workerSource } from '../../../scripts/pwa-plugin';

const TEMPLATE = readFileSync('src/platform/web/sw.js', 'utf8');
const SCOPE = 'https://nicosmico.github.io/verteles/';
const FILES = ['assets/index-abc.js', 'assets/index-abc.css', 'icon-192.png', 'index.html', 'manifest.webmanifest'];
const ORIGIN = 'https://nicosmico.github.io';

type Handler = (event: Record<string, unknown>) => void;
type Network = (request: Request) => Promise<Response>;

/** The slice of CacheStorage the worker uses, backed by maps. */
class FakeCaches {
  stores = new Map<string, Map<string, Response>>();

  constructor(private network: Network) {}

  async open(name: string) {
    const store = this.stores.get(name) ?? new Map<string, Response>();
    this.stores.set(name, store);
    return {
      addAll: async (requests: Request[]) => {
        for (const request of requests) {
          const response = await this.network(request);
          if (!response.ok) throw new TypeError('addAll: bad response');
          store.set(request.url, response);
        }
      },
    };
  }

  async match(request: string | Request, options: { cacheName: string }) {
    const url = typeof request === 'string' ? request : request.url;
    return this.stores.get(options.cacheName)?.get(url)?.clone();
  }

  async keys() {
    return [...this.stores.keys()];
  }

  async delete(name: string) {
    return this.stores.delete(name);
  }
}

interface Options {
  scope?: string;
  version?: string;
  files?: string[];
  /** The network: by default every URL answers its own address. */
  network?: Network;
  caches?: FakeCaches;
}

function loadWorker(options: Options = {}) {
  const scope = options.scope ?? SCOPE;
  const network: Network = options.network ?? (async (request) => new Response(`network:${request.url}`));
  const caches = options.caches ?? new FakeCaches(network);
  const handlers = new Map<string, Handler>();
  const calls = { skipWaiting: 0, claim: 0, fetched: [] as string[] };
  const sandbox: Record<string, unknown> = {
    registration: { scope },
    addEventListener: (type: string, handler: Handler) => handlers.set(type, handler),
    skipWaiting: async () => void calls.skipWaiting++,
    clients: { claim: async () => void calls.claim++ },
    caches,
    fetch: (input: string | Request, init?: RequestInit) => {
      const request = typeof input === 'string' ? new Request(input, init) : input;
      calls.fetched.push(request.url);
      return network(request);
    },
    Request,
    Response,
    URL,
    Promise,
    // The 4 s wait for a slow network, shortened.
    setTimeout: (callback: () => void) => setTimeout(callback, 5),
  };
  sandbox.self = sandbox;
  runInNewContext(workerSource(TEMPLATE, { version: options.version ?? 'v1', files: options.files ?? FILES }), sandbox);

  /** Fires a lifecycle event and waits for what the worker passed to waitUntil. */
  async function lifecycle(type: 'install' | 'activate') {
    let pending: Promise<unknown> = Promise.resolve();
    handlers.get(type)!({ waitUntil: (promise: Promise<unknown>) => (pending = promise) });
    await pending;
  }

  /** Fires a fetch: the response the worker chose, or undefined when it left the request to the browser. */
  async function fetchEvent(url: string, init: { method?: string; mode?: string } = {}) {
    let answer: Promise<Response> | undefined;
    const request = { url, method: init.method ?? 'GET', mode: init.mode ?? 'cors' };
    handlers.get('fetch')!({ request, respondWith: (promise: Promise<Response>) => (answer = promise) });
    return answer && (await answer);
  }

  return { caches, calls, lifecycle, fetchEvent };
}

const cacheName = (version: string, scope = SCOPE) => `verteles@${scope}@${version}`;

describe('install', () => {
  it('keeps every file of the build in the cache of its version, then takes over without waiting', async () => {
    const worker = loadWorker();
    await worker.lifecycle('install');

    expect([...worker.caches.stores.get(cacheName('v1'))!.keys()].sort()).toEqual(FILES.map((file) => SCOPE + file).sort());
    expect(worker.calls.skipWaiting).toBe(1);
  });

  it('does not install when a file cannot be fetched, so the old complete copy stays', async () => {
    const worker = loadWorker({ network: async (request) => (request.url.endsWith('.css') ? new Response('', { status: 404 }) : new Response('ok')) });

    await expect(worker.lifecycle('install')).rejects.toThrow();
    expect(worker.calls.skipWaiting).toBe(0);
  });

  it('asks the network, not the browser HTTP cache, for each file', async () => {
    const seen: string[] = [];
    const worker = loadWorker({
      network: async (request) => {
        seen.push(request.cache);
        return new Response('ok');
      },
    });
    await worker.lifecycle('install');
    expect(new Set(seen)).toEqual(new Set(['reload']));
  });
});

describe('activate', () => {
  it('deletes the older copies of its own scope and nothing else, then claims the open pages', async () => {
    const worker = loadWorker({ version: 'v2' });
    const preview = cacheName('p1', `${SCOPE}pr-preview/pr-7/`);
    for (const name of [cacheName('v1'), cacheName('v2'), preview, 'someone-elses-cache']) await worker.caches.open(name);

    await worker.lifecycle('activate');

    expect((await worker.caches.keys()).sort()).toEqual([cacheName('v2'), preview, 'someone-elses-cache'].sort());
    expect(worker.calls.claim).toBe(1);
  });
});

describe('fetch: what the worker answers', () => {
  async function installed(options: Options = {}) {
    const worker = loadWorker(options);
    await worker.lifecycle('install');
    worker.calls.fetched.length = 0;
    return worker;
  }

  it('answers a file of the build from the cache, without the network', async () => {
    const worker = await installed();
    const response = await worker.fetchEvent(`${SCOPE}assets/index-abc.js`);

    expect(await response!.text()).toBe(`network:${SCOPE}assets/index-abc.js`);
    expect(worker.calls.fetched).toEqual([]);
  });

  it.each([SCOPE, `${SCOPE}index.html`, `${SCOPE}?utm=1`])('opens %s from the network when it answers', async (url) => {
    const worker = await installed({ network: async () => new Response('fresh page') });
    const response = await worker.fetchEvent(url, { mode: 'navigate' });

    expect(await response!.text()).toBe('fresh page');
  });

  it('asks the server to revalidate the page, so a release is not held back by the browser HTTP cache', async () => {
    const seen: string[] = [];
    const worker = await installed({
      network: async (request) => {
        seen.push(request.cache);
        return new Response('fresh page');
      },
    });
    seen.length = 0; // what installing asked for is not the point here
    await worker.fetchEvent(SCOPE, { mode: 'navigate' });
    expect(seen).toEqual(['no-cache']);
  });

  it('opens the saved page when there is no network', async () => {
    const worker = await installed();
    worker.calls.fetched.length = 0;
    const offline = loadWorker({
      caches: worker.caches,
      network: async () => {
        throw new TypeError('Failed to fetch');
      },
    });
    const response = await offline.fetchEvent(SCOPE, { mode: 'navigate' });

    expect(await response!.text()).toBe(`network:${SCOPE}index.html`);
  });

  it('opens the saved page when the network answers with an error', async () => {
    const online = await installed();
    const broken = loadWorker({ caches: online.caches, network: async () => new Response('Bad gateway', { status: 502 }) });
    const response = await broken.fetchEvent(SCOPE, { mode: 'navigate' });

    expect(await response!.text()).toBe(`network:${SCOPE}index.html`);
  });

  it('opens the saved page when the network is too slow', async () => {
    const online = await installed();
    const slow = loadWorker({ caches: online.caches, network: () => new Promise<Response>(() => {}) });
    const response = await slow.fetchEvent(SCOPE, { mode: 'navigate' });

    expect(await response!.text()).toBe(`network:${SCOPE}index.html`);
  });

  it('fails like the browser would when there is neither network nor a saved page', async () => {
    const worker = loadWorker({
      network: async () => {
        throw new TypeError('Failed to fetch');
      },
    });
    await expect(worker.fetchEvent(SCOPE, { mode: 'navigate' })).rejects.toThrow('Failed to fetch');
  });

  it('never writes what the network answers into the cache', async () => {
    const worker = await installed({ network: async () => new Response('fresh page') });
    const before = await worker.caches.stores.get(cacheName('v1'))!.get(`${SCOPE}index.html`)!.clone().text();
    await worker.fetchEvent(SCOPE, { mode: 'navigate' });

    expect(await worker.caches.stores.get(cacheName('v1'))!.get(`${SCOPE}index.html`)!.clone().text()).toBe(before);
    expect(worker.caches.stores.size).toBe(1);
  });
});

describe('fetch: what is left to the browser', () => {
  const left: [string, string, { method?: string; mode?: string }?][] = [
    ['a Lista from another origin', 'https://raw.githubusercontent.com/Alplox/json-teles/main/chile.m3u'],
    ['a stream playlist from another origin', 'https://cdn.example.com/live/chile.m3u8'],
    ['a stream segment from another origin', 'https://cdn.example.com/live/seg1.ts'],
    ['an .m3u8 on the same origin and scope', `${SCOPE}live/canal.m3u8`],
    ['an .m4s on the same origin and scope', `${SCOPE}live/seg1.m4s`],
    ['a logo from another origin', 'https://graph.facebook.com/logo.png'],
    ['a same-origin file that is not in the build', `${SCOPE}assets/other.js`],
    ['a file of the build asked with POST', `${SCOPE}assets/index-abc.js`, { method: 'POST' }],
    ['a page of another app on the same origin', `${ORIGIN}/other-project/`, { mode: 'navigate' }],
    ['a page of the scope that is not the app', `${SCOPE}missing`, { mode: 'navigate' }],
    ['a PR preview page', `${SCOPE}pr-preview/pr-7/`, { mode: 'navigate' }],
    ['a PR preview file with the name of a file of the build', `${SCOPE}pr-preview/pr-7/assets/index-abc.js`],
    ['a PR preview index.html', `${SCOPE}pr-preview/pr-7/index.html`, { mode: 'navigate' }],
  ];

  it.each(left)('does not answer %s', async (_name, url, init) => {
    const worker = loadWorker();
    await worker.lifecycle('install');
    expect(await worker.fetchEvent(url, init)).toBeUndefined();
  });

  it('does not keep anything but the build, however many requests went by', async () => {
    const worker = loadWorker();
    await worker.lifecycle('install');
    for (const [, url, init] of left) await worker.fetchEvent(url, init);

    expect([...worker.caches.stores.get(cacheName('v1'))!.keys()].sort()).toEqual(FILES.map((file) => SCOPE + file).sort());
  });
});

describe('scope', () => {
  it('works from the root of a site as well as from a sub-path', async () => {
    const root = 'https://example.test/';
    const worker = loadWorker({ scope: root });
    await worker.lifecycle('install');

    expect(await worker.fetchEvent(`${root}assets/index-abc.js`)).toBeDefined();
    expect(await worker.fetchEvent(root, { mode: 'navigate' })).toBeDefined();
    expect(await worker.fetchEvent(`${SCOPE}assets/index-abc.js`)).toBeUndefined();
  });

  it('a PR preview worker answers its own folder', async () => {
    const preview = `${SCOPE}pr-preview/pr-7/`;
    const worker = loadWorker({ scope: preview });
    await worker.lifecycle('install');

    expect(await worker.fetchEvent(`${preview}assets/index-abc.js`)).toBeDefined();
    expect(await worker.fetchEvent(preview, { mode: 'navigate' })).toBeDefined();
    expect([...worker.caches.stores.keys()]).toEqual([cacheName('v1', preview)]);
  });
});
