// Registers the web build's service worker (sw.js, written by scripts/pwa-plugin.ts). Web only: the Tizen
// adapter never imports this, so that build carries none of it.

interface Env {
  serviceWorker: Pick<ServiceWorkerContainer, 'register'> | undefined;
  /** Runs `run` once the page has finished loading (right away if it already has). */
  whenLoaded(run: () => void): void;
}

const browser = (): Env => ({
  serviceWorker: 'serviceWorker' in navigator ? navigator.serviceWorker : undefined,
  whenLoaded: (run) => {
    if (document.readyState === 'complete') run();
    else window.addEventListener('load', run, { once: true });
  },
});

/**
 * `./sw.js` is relative to the page, so the worker's scope is the folder the app is served from: the site root,
 * a GitHub Pages sub-path, or a PR preview's own folder (each preview has its own worker).
 * It waits for `load` so it never competes with the app starting, and never reports a failure: without the
 * worker the app is just a web page again.
 */
export function registerServiceWorker(env: Env = browser()): void {
  const { serviceWorker } = env;
  if (!serviceWorker) return;
  env.whenLoaded(() => {
    // `updateViaCache: 'none'`: the browser asks the network for sw.js itself every time it checks for a new release.
    serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' }).catch(() => {});
  });
}
