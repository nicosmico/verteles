// Probes the Sources of Verteles Chile (spec fase 5, "Probar las Fuentes"): asks each Source's server, 20 at a time,
// and turns the answer into `ok`, `geo` or `falla` (plus whether the web page's origin may read it, `cors`).
// It reuses the single-Source prober of scripts/probe-sources.mjs; this file only decides what an answer means and
// bounds the whole run. The ordering and the streaks are pure code in src/domain/playlist/chileProbe.ts.
import { classify, probe as probeSource } from './probe-sources.mjs';

/** One request to a Source may take this long (a master playlist makes two: the manifest and its first variant). */
export const PROBE_TIMEOUT_MS = 8_000;
export const PROBE_CONCURRENCY = 20;
/** The whole probe stops here, whatever is left: ≈ 360 Sources at 20 at a time need about a minute when most answer. */
export const PROBE_TOTAL_MS = 240_000;

/** A country block answers like this; it says nothing about the stream being down. */
const BLOCKED = new Set([403, 451]);

const hostOf = (url) => {
  try {
    return new URL(url).host;
  } catch {
    return null;
  }
};

/** A redirect to another host that ends in an HTML page and not in a manifest is a block page, not a stream. */
function isBlockPage(result) {
  if (result.manifest || !result.finalUrl || !/html/i.test(result.contentType ?? '')) return false;
  return hostOf(result.finalUrl) !== hostOf(result.url);
}

/**
 * What one probe result means. Alive: 200 and a body that starts with #EXTM3U, and, for a master playlist, its first
 * variant too. A country block (403 / 451, or a block page) is `geo`. Anything else (timeout, DNS, 404, 410, 5xx, a
 * body that is not an M3U) is `falla`. `cors` is only for a Source that is alive: its manifest, and the variant, let
 * the web page's origin read them (the same rule scripts/probe-sources.mjs counts as "con CORS").
 */
export function outcomeOfProbe(result) {
  const geo = { estado: 'geo', cors: false };
  const falla = { estado: 'falla', cors: false };
  if (result.status === null) return falla;
  if (BLOCKED.has(result.status) || isBlockPage(result)) return geo;
  if (result.status !== 200 || !result.manifest) return falla;
  if (result.variantUrl) {
    if (BLOCKED.has(result.variantStatus)) return geo;
    if (result.variantStatus !== 200 || result.variantManifest !== true) return falla;
  }
  return { estado: 'ok', cors: classify(result) === 'okWithCors' };
}

/**
 * Probes every URL: `concurrency` at a time, each request with its own time limit, and the whole run with a total one.
 * When the total time is up the requests in flight are aborted and the rest are not started: they come back in
 * `unprobed`, not as failures (we did not get to ask). Resolves only when every request has ended, so nothing is left
 * hanging.
 *
 * `prober(url, { timeoutMs, signal })` answers like `probe` of scripts/probe-sources.mjs; the tests pass a fake one.
 */
export async function probeSources(urls, { prober = defaultProber, concurrency = PROBE_CONCURRENCY, timeoutMs = PROBE_TIMEOUT_MS, totalMs = PROBE_TOTAL_MS } = {}) {
  const outcomes = new Map();
  const unique = [...new Set(urls)];
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), totalMs);
  // Even a prober that ignores the signal cannot keep the run past its total time.
  const timeUp = new Promise((resolve) => stop.signal.addEventListener('abort', () => resolve({ status: null })));
  let next = 0;
  try {
    await Promise.all(
      Array.from({ length: Math.min(concurrency, unique.length) }, async () => {
        while (next < unique.length && !stop.signal.aborted) {
          const url = unique[next++];
          let result;
          try {
            result = await Promise.race([prober(url, { timeoutMs, signal: stop.signal }), timeUp]);
          } catch {
            result = { status: null };
          }
          // An answer cut short by the total time says nothing about the Source.
          if (stop.signal.aborted && result.status === null) continue;
          outcomes.set(url, outcomeOfProbe(result));
        }
      }),
    );
  } finally {
    clearTimeout(timer);
  }
  return { outcomes, unprobed: unique.length - outcomes.size };
}

const defaultProber = (url, { timeoutMs, signal }) => probeSource({ channel: '', url }, timeoutMs, signal);
