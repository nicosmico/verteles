import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parsePreviousReport, type ProbeOutcome } from '../src/domain/playlist/chileProbe';
import { checkChileSanity } from '../src/domain/playlist/chileSanity';
import { importPlaylist } from '../src/domain/playlist/importPlaylist';
import { buildChile, FIXTURE_OF } from './chile.mjs';
import { parseOrigins } from './chile-origins.mjs';

// The whole job on the example Listas, with a fake prober instead of the network.
const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const origins = parseOrigins(read('data/chile/origenes.json')).map(({ url: _url, ...origin }) => ({
  ...origin,
  text: read(FIXTURE_OF[origin.id] as string),
  stale: false,
  downloadedAt: null,
  error: null,
}));
const table = read('data/chile/canales.json');
const numbering = read('data/chile/numeracion.json');

type Answer = (url: string) => ProbeOutcome | undefined;
/** A prober that answers each URL with `answer`; a URL it returns nothing for counts as not probed. */
const prober = (answer: Answer) => async (urls: string[]) => {
  const outcomes = new Map<string, ProbeOutcome>();
  for (const url of urls) {
    const outcome = answer(url);
    if (outcome) outcomes.set(url, outcome);
  }
  return { outcomes, unprobed: urls.length - outcomes.size };
};
const alive: ProbeOutcome = { estado: 'ok', cors: false };
const down: ProbeOutcome = { estado: 'falla', cors: false };

describe('buildChile with a prober', () => {
  const plain = buildChile(origins, table, numbering);
  const tvnKey = 'tvn [cl]';
  const sourcesOfTvn = async (m3u: string) => importPlaylist(m3u, { country: 'CL' }).find((c) => c.key === tvnKey)?.sources ?? [];

  it('does not probe, and has no probe section in the report, without a prober', async () => {
    const { report } = await plain;

    expect(report.prueba).toBeUndefined();
    expect(report.origenes.map((o) => o.id)).toEqual(['alplox', 'iptv-org', 'free-tv']);
  });

  it('puts the live Sources first and loses none, so the Lista has the same Channels and Sources as without the probe', async () => {
    const before = await plain;
    const [first, ...rest] = await sourcesOfTvn(before.m3u);
    expect(rest.length).toBeGreaterThan(0);

    const probed = await buildChile(origins, table, numbering, { prober: prober((url) => (url === first ? down : alive)) });

    const after = await sourcesOfTvn(probed.m3u);
    expect(after.slice().sort()).toEqual([first, ...rest].sort());
    // The first Source failed once only: it is not last yet. Fail it 3 runs in a row and it is.
    expect(after[0]).toBe(rest[0]);
    expect(importPlaylist(probed.m3u, { country: 'CL' }).reduce((sum, c) => sum + c.sources.length, 0)).toBe(probed.report.fuentes);
    expect(probed.report.fuentes).toBe(before.report.fuentes);
    expect(probed.report.canales).toBe(before.report.canales);
  });

  it('reads the failure streaks from the report of the previous run and writes them in the new one, until the Source recovers', async () => {
    const [first] = await sourcesOfTvn((await plain).m3u);
    const dead = prober((url) => (url === first ? down : alive));
    const back = prober(() => alive);

    const day1 = await buildChile(origins, table, numbering, { prober: dead });
    const day2 = await buildChile(origins, table, numbering, { prober: dead, previousFailures: parsePreviousReport(JSON.stringify(day1.report)).failures });
    const day3 = await buildChile(origins, table, numbering, { prober: dead, previousFailures: parsePreviousReport(JSON.stringify(day2.report)).failures });

    expect(day2.report.fuentesProbadas?.[first as string]?.fallasSeguidas).toBe(2);
    expect((await sourcesOfTvn(day2.m3u))[0]).not.toBe(first);
    expect(day3.report.fuentesProbadas?.[first as string]?.fallasSeguidas).toBe(3);
    expect((await sourcesOfTvn(day3.m3u)).at(-1)).toBe(first);

    const day4 = await buildChile(origins, table, numbering, { prober: back, previousFailures: parsePreviousReport(JSON.stringify(day3.report)).failures });
    expect(day4.report.fuentesProbadas?.[first as string]?.fallasSeguidas).toBe(0);
    expect((await sourcesOfTvn(day4.m3u))[0]).toBe(first);
  });

  it('writes verteles-cors only on the Sources that answered with CORS, and says in the report where the probe ran from', async () => {
    const withCors = (url: string): ProbeOutcome => ({ estado: 'ok', cors: url.includes('iptv') });

    const { m3u, report } = await buildChile(origins, table, numbering, { prober: prober(withCors) });

    const lines = m3u.split('\n');
    const corsEntries = lines.map((line, at) => [line, lines[at + 1]] as const).filter(([line]) => line.includes('verteles-cors="1"'));
    expect(corsEntries.length).toBeGreaterThan(0);
    for (const [, url] of corsEntries) expect(url).toContain('iptv');
    expect(report.prueba?.conCors).toBe(corsEntries.length);
    expect(report.prueba?.desde).toMatch(/fuera de Chile/);
    expect(report.generadoEn).toMatch(/^\d{4}-\d\d-\d\dT/);
  });

  it('keeps every Channel in the Lista when no Source of it answered', async () => {
    const { report, m3u } = await buildChile(origins, table, numbering, { prober: prober(() => down) });

    expect(importPlaylist(m3u, { country: 'CL' })).toHaveLength(report.canales);
    expect(report.prueba?.canalesSinFuenteViva).toHaveLength(report.canales);
    expect(report.prueba).toMatchObject({ ok: 0, fuentes: report.fuentesDistintas });
  });

  it('does not punish a Source blocked by country, and counts the ones the probe did not reach as unknown', async () => {
    const { report } = await buildChile(origins, table, numbering, {
      prober: prober((url) => (url.startsWith('http://') ? { estado: 'geo', cors: false } : undefined)),
    });

    expect(report.prueba?.geo).toBeGreaterThan(0);
    expect(report.prueba).toMatchObject({ falla: 0, fallando: 0 });
    expect(report.prueba?.sinProbar).toBeGreaterThan(0);
  });
});

describe('the sanity check on a whole run', () => {
  const previousChannels = (report: object) => parsePreviousReport(JSON.stringify(report)).channels;

  it('passes the run on the example Listas against its own report', async () => {
    const { report } = await buildChile(origins, table, numbering);

    expect(report.tablaSinFuentes).toEqual([]);
    expect(checkChileSanity(report, previousChannels(report)).ok).toBe(true);
    expect(checkChileSanity(report, null).ok).toBe(true);
  });

  it('fails when a Lista vanished: a Channel of the table is left without Sources and the Channel count drops', async () => {
    const { report: before } = await buildChile(origins, table, numbering);
    const withoutAlplox = origins.map((o) => (o.id === 'alplox' ? { ...o, text: '', stale: false, error: 'HTTP 404' } : o));

    const { report } = await buildChile(withoutAlplox, table, numbering);
    const result = checkChileSanity(report, previousChannels(before));

    expect(result.ok).toBe(false);
    expect(report.tablaSinFuentes.length).toBeGreaterThan(0);
    expect(result.problems.join(' ')).toContain(report.tablaSinFuentes[0] as string);
  });

  it('keeps passing when a Lista fails but its last good copy is used', async () => {
    const { report: before } = await buildChile(origins, table, numbering);
    const oldCopy = origins.map((o) => (o.id === 'alplox' ? { ...o, stale: true, error: 'timeout' } : o));

    const { report } = await buildChile(oldCopy, table, numbering);

    expect(report.origenes.find((o) => o.id === 'alplox')?.copiaVieja).toBe(true);
    expect(checkChileSanity(report, previousChannels(before)).ok).toBe(true);
  });
});
