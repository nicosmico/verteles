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

/** GETs the manifest as the web app would (with its Origin) and records what a browser could see. */
export async function probe({ channel, url }, timeoutMs = TIMEOUT_MS) {
  const result = { channel, url, status: null, error: null, allowOrigin: null, contentType: null, manifest: false };
  try {
    const response = await fetch(url, {
      headers: { Origin: ORIGIN },
      signal: AbortSignal.timeout(timeoutMs),
      redirect: 'follow',
    });
    result.status = response.status;
    result.allowOrigin = response.headers.get('access-control-allow-origin');
    result.contentType = response.headers.get('content-type');
    if (response.body) {
      const reader = response.body.getReader();
      const { value } = await reader.read();
      result.manifest = value !== undefined && new TextDecoder().decode(value.slice(0, 16)).includes('#EXTM3U');
      await reader.cancel();
    }
  } catch (error) {
    result.error = error instanceof Error ? (error.name === 'TimeoutError' ? 'timeout' : (error.cause?.code ?? error.message)) : String(error);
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

async function main(argv) {
  const args = argv.slice(2);
  const option = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : null);
  const source = args.find((arg, i) => !arg.startsWith('--') && !['--country', '--out'].includes(args[i - 1]));
  if (!source) {
    console.error('Uso: node scripts/probe-sources.mjs <ruta o URL del M3U> [--country CL] [--out probe-sources.json]');
    process.exit(2);
  }
  const m3u = /^https?:\/\//.test(source) ? await (await fetch(source)).text() : readFileSync(source, 'utf8');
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
