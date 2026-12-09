#!/usr/bin/env node
// Measures which Sources of a Lista a browser could play: does the stream server answer, and does it send CORS headers?
// Usage: node scripts/probe-sources.mjs <m3u path or URL> [--country CL] [--out probe-sources.json]
// Node 20+, no dependencies. See scripts/probe-sources.README.md.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** The page origin the web app is served from: the one a stream server must allow. */
export const ORIGIN = 'https://nicosmico.github.io';
const TIMEOUT_MS = 10_000;
const CONCURRENCY = 20;

/** Each Source of an M3U with its Channel name (no `(n)` suffix, country tag kept); `country` keeps only `[CC]` ones. */
export function parseEntries(m3u, country = null) {
  const entries = [];
  let channel = null;
  for (const raw of m3u.split(/\r?\n/)) {
    const line = raw.trim();
    if (line.startsWith('#EXTINF')) {
      const title = line.slice(line.lastIndexOf(',') + 1).trim();
      channel = title.replace(/\s*\(\d+\)/, '').trim();
    } else if (line && !line.startsWith('#') && channel !== null) {
      if (!country || channel.toUpperCase().endsWith(`[${country.toUpperCase()}]`)) entries.push({ channel, url: line });
      channel = null;
    }
  }
  return entries;
}

export function allowsOrigin(allowOrigin, origin = ORIGIN) {
  return allowOrigin === '*' || allowOrigin === origin;
}

export function classify(result) {
  if (result.status === null || result.status < 200 || result.status >= 300) return 'unreachable';
  // A master playlist whose variant playlist sends no CORS cannot be played by hls.js either.
  if (result.corsVariant === false) return 'okWithoutCors';
  return allowsOrigin(result.allowOrigin) ? 'okWithCors' : 'okWithoutCors';
}

const empty = () => ({ total: 0, okWithCors: 0, okWithoutCors: 0, unreachable: 0 });

export function summarize(results) {
  const global = empty();
  const byChannel = new Map();
  for (const result of results) {
    const kind = classify(result);
    if (!byChannel.has(result.channel)) byChannel.set(result.channel, { channel: result.channel, ...empty() });
    for (const counts of [global, byChannel.get(result.channel)]) {
      counts.total++;
      counts[kind]++;
    }
  }
  return { global, channels: [...byChannel.values()] };
}

const MAX_BODY_BYTES = 64 * 1024;

/**
 * GETs a URL with the page Origin, reading at most the first 64 KB of the body. `signal` (optional) cuts the request
 * short on top of the time limit: the job uses it to stop every request at once when its total time is up.
 */
async function fetchText(url, timeoutMs, signal) {
  const limit = signal ? AbortSignal.any([AbortSignal.timeout(timeoutMs), signal]) : AbortSignal.timeout(timeoutMs);
  const response = await fetch(url, { headers: { Origin: ORIGIN }, signal: limit, redirect: 'follow' });
  let text = '';
  if (response.body) {
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let bytes = 0;
    while (bytes < MAX_BODY_BYTES) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.length;
      text += decoder.decode(value, { stream: true });
    }
    await reader.cancel();
  }
  return {
    status: response.status,
    url: response.url || url,
    allowOrigin: response.headers.get('access-control-allow-origin'),
    contentType: response.headers.get('content-type'),
    text,
  };
}

/** The first variant playlist of a master playlist (the line after the first #EXT-X-STREAM-INF), resolved against `base`; null for a media playlist. */
export function firstVariantUrl(text, base) {
  const lines = text.split(/\r?\n/).map((l) => l.trim());
  const at = lines.findIndex((l) => l.startsWith('#EXT-X-STREAM-INF'));
  if (at < 0) return null;
  const uri = lines.slice(at + 1).find((l) => l && !l.startsWith('#'));
  if (!uri) return null;
  try {
    return new URL(uri, base).href;
  } catch {
    return null;
  }
}

const isOk = (status) => status !== null && status >= 200 && status < 300;
const errorName = (error) =>
  error instanceof Error ? (error.name === 'TimeoutError' ? 'timeout' : (error.cause?.code ?? error.message)) : String(error);

/**
 * GETs the manifest as the web app would (with its Origin) and records what a browser could see. For a master
 * playlist it also probes the first variant playlist, which hls.js loads right after (CORS applies there too).
 */
export async function probe({ channel, url }, timeoutMs = TIMEOUT_MS, signal) {
  const result = {
    channel, url, status: null, error: null, allowOrigin: null, contentType: null, manifest: false,
    corsManifest: false, variantUrl: null, variantStatus: null, corsVariant: null, variantManifest: null, finalUrl: null,
  };
  let text = '';
  try {
    const first = await fetchText(url, timeoutMs, signal);
    result.status = first.status;
    result.finalUrl = first.url;
    result.allowOrigin = first.allowOrigin;
    result.contentType = first.contentType;
    text = first.text;
    result.manifest = text.trimStart().startsWith('#EXTM3U');
    result.corsManifest = isOk(first.status) && allowsOrigin(first.allowOrigin);
    result.variantUrl = result.manifest ? firstVariantUrl(text, first.url) : null;
  } catch (error) {
    result.error = errorName(error);
    return result;
  }
  if (result.variantUrl) {
    try {
      const variant = await fetchText(result.variantUrl, timeoutMs, signal);
      result.variantStatus = variant.status;
      result.variantManifest = variant.text.trimStart().startsWith('#EXTM3U');
      result.corsVariant = isOk(variant.status) && allowsOrigin(variant.allowOrigin);
    } catch {
      result.corsVariant = false;
    }
  }
  return result;
}

async function mapLimit(items, limit, run) {
  const out = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const index = next++;
        out[index] = await run(items[index]);
      }
    }),
  );
  return out;
}

const line = (name, c) =>
  `${name.padEnd(40)} total ${String(c.total).padStart(3)}  con CORS ${String(c.okWithCors).padStart(3)}  sin CORS ${String(c.okWithoutCors).padStart(3)}  inalcanzables ${String(c.unreachable).padStart(3)}`;

async function fetchList(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS * 3) });
  if (!res.ok) throw new Error(`No se pudo bajar la Lista: HTTP ${res.status}`);
  return res.text();
}

async function main(argv) {
  const args = argv.slice(2);
  const option = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : null);
  const source = args.find((arg, i) => !arg.startsWith('--') && !['--country', '--out'].includes(args[i - 1]));
  if (!source) {
    console.error('Uso: node scripts/probe-sources.mjs <ruta o URL del M3U> [--country CL] [--out probe-sources.json]');
    process.exit(2);
  }
  const m3u = /^https?:\/\//.test(source) ? await fetchList(source) : readFileSync(source, 'utf8');
  const entries = parseEntries(m3u, option('--country'));
  console.log(`Probando ${entries.length} Fuentes (GET con Origin ${ORIGIN}, ${TIMEOUT_MS / 1000} s de límite)…`);
  const results = await mapLimit(entries, CONCURRENCY, probe);
  const summary = summarize(results);
  for (const channel of summary.channels) console.log(line(channel.channel, channel));
  console.log('\n' + line('TOTAL', summary.global));
  const out = option('--out') ?? 'probe-sources.json';
  writeFileSync(out, JSON.stringify({ origin: ORIGIN, probedAt: new Date().toISOString(), summary, results }, null, 2));
  console.log(`JSON: ${out}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main(process.argv);
