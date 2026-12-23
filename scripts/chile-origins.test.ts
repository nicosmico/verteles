import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { mergeChile, parseChileTable } from '../src/domain/playlist/chileMerge';
import { parsePreviousReport } from '../src/domain/playlist/chileProbe';
import { downloadText, loadOrigins, parseOrigins, type OriginSpec } from './chile-origins.mjs';

const m3u = (...lines: string[]) => ['#EXTM3U', ...lines].join('\n');
const entry = (title: string, url: string, attributes = '') => [`#EXTINF:-1${attributes}, ${title}`, url];

const SPECS: OriginSpec[] = [
  { id: 'alplox', url: 'https://alplox.example/channels.m3u', priority: 1, filter: 'country-tag', active: true, license: 'Unlicense' },
  { id: 'iptv-org', url: 'https://iptv.example/cl.m3u', priority: 2, filter: 'all', active: true, license: 'Unlicense' },
  { id: 'free-tv', url: 'https://free.example/playlist.m3u8', priority: 3, filter: 'chile-group', active: true, license: 'sin licencia encontrada' },
];

const BODIES: Record<string, string> = {
  'https://alplox.example/channels.m3u': m3u(...entry('TVN [CL]', 'https://a.example/tvn.m3u8'), ...entry('Globo [BR]', 'https://a.example/globo.m3u8')),
  'https://iptv.example/cl.m3u': m3u(...entry('Mega (720p)', 'https://i.example/mega.m3u8')),
  'https://free.example/playlist.m3u8': m3u(
    ...entry('Canal 13', 'https://f.example/13.m3u8', ' group-title="Chile"'),
    ...entry('Rede Globo', 'https://f.example/globo.m3u8', ' group-title="Brazil"'),
  ),
};

/** A fetch that serves BODIES, except for the URLs in `fail` (status) or `hang`. It records every request. */
function fakeFetch({ fail = {}, hang = [] }: { fail?: Record<string, number>; hang?: string[] } = {}) {
  const requested: string[] = [];
  const fetch = (async (url: string, init?: { signal?: AbortSignal }) => {
    requested.push(url);
    if (hang.includes(url)) {
      return new Promise((_, reject) => init?.signal?.addEventListener('abort', () => reject(init.signal?.reason)));
    }
    if (fail[url]) return new Response('error', { status: fail[url] });
    return new Response(BODIES[url] ?? 'not found', { status: BODIES[url] ? 200 : 404 });
  }) as unknown as typeof globalThis.fetch;
  return { fetch, requested };
}

const noCopy = async () => null;

describe('parseOrigins', () => {
  it('reads origenes.json of the repo: Alplox first, three origins, each with its licence', () => {
    const origins = parseOrigins(readFileSync(new URL('../data/chile/origenes.json', import.meta.url), 'utf8'));

    expect(origins.map((o) => [o.id, o.priority, o.active, o.filter])).toEqual([
      ['alplox', 1, true, 'country-tag'],
      ['iptv-org', 2, true, 'all'],
      ['free-tv', 3, true, 'chile-group'],
    ]);
    for (const origin of origins) expect(origin.url, origin.id).toMatch(/^https:\/\/raw\.githubusercontent\.com\//);
    for (const origin of origins) expect(origin.license, origin.id).not.toBe('');
  });

  it('rejects what would break the job: a repeated id, a filter that does not exist, a url that is not https', () => {
    const one = { id: 'a', url: 'https://x.example/a.m3u', prioridad: 1, activa: true, filtro: 'all', licencia: 'Unlicense' };
    const parse = (...items: object[]) => parseOrigins(JSON.stringify({ origenes: items }));

    expect(() => parse(one, one)).toThrow(/repetido/);
    expect(() => parse({ ...one, filtro: 'todo' })).toThrow(/filtro/);
    expect(() => parse({ ...one, url: 'http://x.example/a.m3u' })).toThrow(/https/);
    expect(() => parse({ ...one, activa: 'si' })).toThrow(/activa/);
    expect(() => parse({ ...one, licencia: '' })).toThrow(/licencia/);
    expect(() => parseOrigins('{}')).toThrow(/origenes/);
  });
});

describe('downloadText', () => {
  it('gives the text of a Lista', async () => {
    const { fetch } = fakeFetch();

    expect(await downloadText('https://iptv.example/cl.m3u', { fetch })).toBe(BODIES['https://iptv.example/cl.m3u']);
  });

  it('fails on an error status, on a body that is not an M3U and on no answer in time', async () => {
    const { fetch } = fakeFetch({ fail: { 'https://iptv.example/cl.m3u': 503 }, hang: ['https://alplox.example/channels.m3u'] });

    await expect(downloadText('https://iptv.example/cl.m3u', { fetch })).rejects.toThrow('HTTP 503');
    await expect(downloadText('https://nowhere.example/x', { fetch })).rejects.toThrow('HTTP 404');
    await expect(downloadText('https://alplox.example/channels.m3u', { fetch, timeoutMs: 20 })).rejects.toThrow(/sin respuesta/);
    const html = (async () => new Response('<html>blocked</html>')) as unknown as typeof globalThis.fetch;
    await expect(downloadText('https://x.example/a', { fetch: html })).rejects.toThrow(/M3U/);
  });

  it('gives a text that is not an M3U when asked to, like the JSON report of the previous run', async () => {
    const report = JSON.stringify({ canales: 265, fuentesProbadas: { 'https://a.example/tvn.m3u8': { fallasSeguidas: 2 } } });
    const site = (async () => new Response(report)) as unknown as typeof globalThis.fetch;

    const text = await downloadText('https://site.example/chile/chile.json', { fetch: site, requireM3u: false });

    expect(parsePreviousReport(text)).toEqual({ failures: { 'https://a.example/tvn.m3u8': 2 }, downloadedAt: {}, channels: 265 });
  });

  it('stops at the size limit, whether the server declares its size or not', async () => {
    const big = '#EXTM3U\n' + 'x'.repeat(200);
    const withoutLength = (async () => new Response(big)) as unknown as typeof globalThis.fetch;
    const withLength = (async () => new Response(big, { headers: { 'content-length': String(big.length) } })) as unknown as typeof globalThis.fetch;

    await expect(downloadText('https://x.example/a', { fetch: withoutLength, maxBytes: 100 })).rejects.toThrow(/100 bytes/);
    await expect(downloadText('https://x.example/a', { fetch: withLength, maxBytes: 100 })).rejects.toThrow(/100 bytes/);
    expect(await downloadText('https://x.example/a', { fetch: withoutLength, maxBytes: 1000 })).toBe(big);
  });

  it('stops reading a body that never ends', async () => {
    const endless = (async () => {
      let sent = 0;
      return new Response(
        new ReadableStream({
          pull(controller) {
            controller.enqueue(new TextEncoder().encode(sent++ === 0 ? '#EXTM3U\n' : 'x'.repeat(64)));
          },
        }),
      );
    }) as unknown as typeof globalThis.fetch;

    await expect(downloadText('https://x.example/a', { fetch: endless, maxBytes: 1000 })).rejects.toThrow(/1000 bytes/);
  });
});

describe('loadOrigins', () => {
  it('downloads every active origin, in parallel, and gives each good download back as its last good copy', async () => {
    const { fetch, requested } = fakeFetch();

    const { origins, copies } = await loadOrigins(SPECS, { fetch, lastGood: noCopy, now: '2026-12-09T07:00:00.000Z' });

    expect(requested.sort()).toEqual(SPECS.map((s) => s.url).sort());
    expect(origins.map((o) => [o.id, o.stale, o.downloadedAt, o.error])).toEqual([
      ['alplox', false, '2026-12-09T07:00:00.000Z', null],
      ['iptv-org', false, '2026-12-09T07:00:00.000Z', null],
      ['free-tv', false, '2026-12-09T07:00:00.000Z', null],
    ]);
    expect(copies.map((c) => c.id).sort()).toEqual(['alplox', 'free-tv', 'iptv-org']);
    expect(copies.find((c) => c.id === 'iptv-org')?.text).toBe(BODIES['https://iptv.example/cl.m3u']);
  });

  it('uses the last good copy of an origin whose download fails, and says so', async () => {
    const { fetch } = fakeFetch({ fail: { 'https://iptv.example/cl.m3u': 503 } });
    const old = m3u(...entry('Mega Antiguo (720p)', 'https://i.example/viejo.m3u8'));

    const { origins, copies } = await loadOrigins(SPECS, {
      fetch,
      lastGood: async (id) => (id === 'iptv-org' ? old : null),
      previousDownloadedAt: { 'iptv-org': '2026-12-08T07:00:00.000Z' },
      now: '2026-12-09T07:00:00.000Z',
    });

    const iptv = origins.find((o) => o.id === 'iptv-org');
    expect(iptv).toMatchObject({ text: old, stale: true, downloadedAt: '2026-12-08T07:00:00.000Z', error: 'HTTP 503' });
    expect(origins.find((o) => o.id === 'alplox')?.stale).toBe(false);
    // The old copy is kept as the last good one, so the next run can use it again.
    expect(copies.find((c) => c.id === 'iptv-org')?.text).toBe(old);
  });

  it('uses the last good copy when the origin does not answer in time', async () => {
    const { fetch } = fakeFetch({ hang: ['https://alplox.example/channels.m3u'] });
    const old = m3u(...entry('TVN [CL]', 'https://a.example/old.m3u8'));

    const { origins } = await loadOrigins(SPECS, { fetch, lastGood: async (id) => (id === 'alplox' ? old : null), timeoutMs: 20 });

    expect(origins[0]).toMatchObject({ id: 'alplox', text: old, stale: true });
    expect(origins[0]?.error).toMatch(/sin respuesta/);
  });

  it('brings nothing from an origin that failed and has no copy, and says so', async () => {
    const { fetch } = fakeFetch({ fail: { 'https://free.example/playlist.m3u8': 404 } });

    const { origins, copies } = await loadOrigins(SPECS, { fetch, lastGood: noCopy });

    expect(origins[2]).toMatchObject({ id: 'free-tv', text: '', stale: false, downloadedAt: null });
    expect(origins[2]?.error).toMatch(/HTTP 404.*sin copia/);
    expect(copies.map((c) => c.id)).not.toContain('free-tv');
  });

  it('skips an inactive origin: it is not even requested, and the report keeps its licence', async () => {
    const { fetch, requested } = fakeFetch();
    const specs = SPECS.map((s) => (s.id === 'free-tv' ? { ...s, active: false } : s));

    const { origins, copies } = await loadOrigins(specs, { fetch, lastGood: noCopy });
    const { report } = mergeChile(origins, { canales: [] });

    expect(requested).not.toContain('https://free.example/playlist.m3u8');
    expect(copies.map((c) => c.id)).not.toContain('free-tv');
    expect(report.origenes.find((o) => o.id === 'free-tv')).toMatchObject({ activa: false, canales: 0, fuentes: 0, licencia: 'sin licencia encontrada' });
  });

  it('gives the merge each origin with its own filter', async () => {
    const { fetch } = fakeFetch();

    const { origins } = await loadOrigins(SPECS, { fetch, lastGood: noCopy });
    const { channels, report } = mergeChile(origins, { canales: [] });

    // Alplox keeps only [CL], Free-TV only the Grupo Chile, iptv-org everything.
    expect(channels.map((c) => c.name)).toEqual(['TVN', 'Mega', 'Canal 13']);
    expect(report.origenes.map((o) => [o.id, o.canales, o.fuentes])).toEqual([
      ['alplox', 1, 1],
      ['iptv-org', 1, 1],
      ['free-tv', 1, 1],
    ]);
  });

  it('with the real origenes.json and the real Listas of the fixtures, still builds the Lista (a failing origin does not stop the others)', async () => {
    const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
    const specs = parseOrigins(read('../data/chile/origenes.json'));
    const files: Record<string, string> = {
      alplox: read('../src/domain/playlist/fixtures/alplox-2026-11-26.m3u'),
      'iptv-org': read('../src/domain/playlist/fixtures/chile/iptv-org-cl-2026-12-09.m3u'),
      'free-tv': read('../src/domain/playlist/fixtures/chile/free-tv-chile-2026-12-09.m3u8'),
    };
    const byUrl = new Map(specs.map((s) => [s.url, files[s.id] as string]));
    const fetch = (async (url: string) => {
      if (url === specs[1]?.url) return new Response('', { status: 500 });
      return new Response(byUrl.get(url));
    }) as unknown as typeof globalThis.fetch;

    const { origins } = await loadOrigins(specs, { fetch, lastGood: async (id) => files[id] ?? null });
    const table = parseChileTable(read('../data/chile/canales.json'));
    const { report } = mergeChile(origins, table);

    expect(report.origenes.map((o) => [o.id, o.copiaVieja])).toEqual([
      ['alplox', false],
      ['iptv-org', true],
      ['free-tv', false],
    ]);
    expect(report.canales).toBeGreaterThanOrEqual(255);
    expect(report.canales).toBeLessThanOrEqual(285);
  });
});
