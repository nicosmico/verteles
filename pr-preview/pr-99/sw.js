const BUILD = {"version":"f90e79cc12e8","files":["apple-touch-icon.png","assets/ListsViews-DgC8OknM.js","assets/PanelButtons-DKMFmb6w.css","assets/PanelButtons-IbCUO-Dq.js","assets/PhoneCatalog-rvkubE0H.js","assets/PhoneSheets-CyiLzOkL.js","assets/PhoneSheets-K-l6rmwn.css","assets/aboutText-BKuMex_g.js","assets/big-shoulders-display-latin-900-normal-CW8trzgu.woff2","assets/catalog-ykfgLjgc.js","assets/hls.light-C0jAqmf1.js","assets/ibm-plex-mono-latin-400-normal-C2stjEgX.woff2","assets/ibm-plex-mono-latin-500-normal-DR1F574W.woff2","assets/ibm-plex-mono-latin-600-normal-BLxiaB8D.woff2","assets/index-BAVL0Rb5.css","assets/index-Piwg3opt.js","assets/inter-latin-400-normal-C38fXH4l.woff2","assets/inter-latin-500-normal-Cerq10X2.woff2","assets/inter-latin-600-normal-LgqL8muc.woff2","assets/rolldown-runtime-P3Pd_6ND.js","favicon.png","favicon.svg","icon-192.png","icon-512.png","icon-maskable-512.png","index.html","manifest.webmanifest"]};
// Verteles service worker (web build only). Plain ES2020: a classic worker, no imports.
// The build puts `const BUILD = { version, files }` in front of this file (scripts/pwa-plugin.ts).
// Design and the reasons for it: docs/specs/fase-4-app-instalable.md and docs/adr/0014-app-instalable-sin-dependencias.md.
//
// What it does: keeps the app itself (every file of the build) so it opens without network, and nothing else.
// A closed list, on purpose: Listas, streams, logos and every other origin never reach respondWith, so they
// can never be kept here (the Listas live in IndexedDB, saved by the app).

const SCOPE = self.registration.scope;
const SCOPE_URL = new URL(SCOPE);
// One cache per scope and version. PR previews live on the same origin under pr-preview/, each with its own
// worker and scope; the prefix keeps one worker from cleaning up another's cache.
const CACHE_PREFIX = `verteles@${SCOPE}@`;
const CACHE = CACHE_PREFIX + BUILD.version;
const INDEX = new URL('index.html', SCOPE).href;
const NAVIGATION_TIMEOUT_MS = 4000;

/** The files of this build, as absolute URLs. */
const KEPT = new Set(BUILD.files.map((file) => new URL(file, SCOPE).href));

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      // 'reload' skips the browser's HTTP cache, so the copy is exactly what the server has now. addAll is
      // all or nothing: a failed download leaves the previous complete copy in charge.
      .then((cache) => cache.addAll([...KEPT].map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (request.mode === 'navigate') {
    if (isAppPage(url)) event.respondWith(openPage(request));
    return;
  }
  if (url.search === '' && KEPT.has(url.origin + url.pathname)) event.respondWith(fromCache(request));
});

/** The app's own page: the root of the scope or its index.html. Anything else (a PR preview folder, another page) is not ours. */
function isAppPage(url) {
  return url.origin === SCOPE_URL.origin && (url.pathname === SCOPE_URL.pathname || url.pathname === `${SCOPE_URL.pathname}index.html`);
}

function savedPage() {
  return caches.match(INDEX, { cacheName: CACHE, ignoreVary: true });
}

/**
 * Network first, so a new release shows up as soon as the app opens with network. The saved page is for when
 * the network fails, answers with an error or takes too long. What the network answers is never saved: the
 * saved page always belongs to the same build as the saved files.
 */
async function openPage(request) {
  // 'no-cache' revalidates with the server: GitHub Pages lets browsers keep a page for 10 minutes, which would
  // delay a release by as much. (A 304 costs almost nothing.)
  const network = fetch(request.url, { cache: 'no-cache' });
  const tooSlow = new Promise((_, reject) => setTimeout(() => reject(new Error('slow')), NAVIGATION_TIMEOUT_MS));
  tooSlow.catch(() => {});
  try {
    const response = await Promise.race([network, tooSlow]);
    if (response.ok || response.type === 'opaqueredirect') return response;
    return (await savedPage()) || response;
  } catch (error) {
    network.catch(() => {});
    // With nothing saved, waiting for the network is all there is.
    return (await savedPage()) || network;
  }
}

/** The files of the build never change under their name, so the saved copy is the answer. */
async function fromCache(request) {
  return (await caches.match(request.url, { cacheName: CACHE, ignoreVary: true })) || fetch(request);
}
