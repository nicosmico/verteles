import { describe, expect, it } from 'vitest';
import { mergeChile, writeChileM3u, type ChileOrigin, type ChileProbeResult, type ChileTable } from './chileMerge';
import { parsePreviousReport, updateHealth, type ProbeOutcome } from './chileProbe';
import { importPlaylist } from './importPlaylist';

const m3u = (...lines: string[]) => ['#EXTM3U', ...lines].join('\n');
const entry = (title: string, url: string, attributes = '') => [`#EXTINF:-1${attributes}, ${title}`, url];

const alplox = (...lines: string[]): ChileOrigin => ({ id: 'alplox', priority: 1, filter: 'country-tag', text: m3u(...lines) });
const iptvOrg = (...lines: string[]): ChileOrigin => ({ id: 'iptv-org', priority: 2, filter: 'all', text: m3u(...lines) });
const freeTv = (...lines: string[]): ChileOrigin => ({ id: 'free-tv', priority: 3, filter: 'chile-group', text: m3u(...lines) });

const noTable: ChileTable = { canales: [] };

describe('mergeChile with a probe', () => {
  const URLS = {
    answers: 'https://a.example/answers.m3u8',
    answersHttp: 'http://a.example/answers.m3u8',
    blocked: 'https://a.example/blocked.m3u8',
    unknown: 'https://a.example/unknown.m3u8',
    failedOnce: 'https://a.example/once.m3u8',
    failing: 'https://a.example/failing.m3u8',
  };
  const origin = () =>
    alplox(
      ...entry('Canal X [CL]', URLS.failing),
      ...entry('Canal X (2) [CL]', URLS.failedOnce),
      ...entry('Canal X (3) [CL]', URLS.blocked),
      ...entry('Canal X (4) [CL]', URLS.unknown),
      ...entry('Canal X (5) [CL]', URLS.answersHttp),
      ...entry('Canal X (6) [CL]', URLS.answers),
    );
  const probe = (outcomes: Record<string, ProbeOutcome>, previous: Record<string, number> = {}): ChileProbeResult => ({
    health: updateHealth(Object.values(URLS), new Map(Object.entries(outcomes)), previous),
    probedAt: '2026-12-09T07:00:00.000Z',
  });
  const down: ProbeOutcome = { estado: 'falla', cors: false };
  const live: ProbeOutcome = { estado: 'ok', cors: false };
  const sourcesOf = (result: ChileProbeResult) => mergeChile([origin()], noTable, undefined, result).channels[0]?.sources;

  it('puts the Sources that answered first, the unknown ones next and the ones failing for 3 runs last', () => {
    const result = probe(
      { [URLS.answers]: live, [URLS.blocked]: { estado: 'geo', cors: false }, [URLS.failedOnce]: down, [URLS.failing]: down },
      { [URLS.failing]: 2 },
    );

    expect(sourcesOf(result)).toEqual([URLS.answers, URLS.failedOnce, URLS.blocked, URLS.unknown, URLS.answersHttp, URLS.failing]);
  });

  it('does not push a country block down: it stays with the unknown ones, in its place', () => {
    const blocked = probe({ [URLS.blocked]: { estado: 'geo', cors: false } });
    const unprobed = probe({});

    expect(sourcesOf(blocked)).toEqual(sourcesOf(unprobed));
  });

  it('does not move a Source to the end for one or two failures, only for the third in a row', () => {
    const second = probe({ [URLS.failing]: down }, { [URLS.failing]: 1 });
    const third = probe({ [URLS.failing]: down }, { [URLS.failing]: 2 });

    expect(sourcesOf(second)?.[0]).toBe(URLS.failing);
    expect(sourcesOf(third)?.at(-1)).toBe(URLS.failing);
  });

  it('brings a Source back to its place the day it answers again', () => {
    const recovered = probe({ [URLS.failing]: live }, { [URLS.failing]: 7 });

    expect(sourcesOf(recovered)?.[0]).toBe(URLS.failing);
    expect(recovered.health[URLS.failing]?.fallasSeguidas).toBe(0);
  });

  it('keeps https before http inside each group', () => {
    const bothAnswer = probe({ [URLS.answersHttp]: live, [URLS.answers]: live });

    expect(sourcesOf(bothAnswer)?.slice(0, 2)).toEqual([URLS.answers, URLS.answersHttp]);
    // A live http Source still goes before an https one of unknown state: the group comes first.
    expect(sourcesOf(probe({ [URLS.answersHttp]: live }))?.[0]).toBe(URLS.answersHttp);
  });

  it('inside a group uses the priority of the Lista de origen, then the quality, then the geo mark', () => {
    const urls = ['https://i.example/480.m3u8', 'https://i.example/1080.m3u8', 'https://i.example/geo.m3u8', 'https://a.example/z.m3u8'];
    const { channels } = mergeChile(
      [
        iptvOrg(...entry('Canal Z (480p)', urls[0] as string), ...entry('Canal Z (1080p)', urls[1] as string), ...entry('Canal Z (1080p) [Geo-blocked]', urls[2] as string)),
        alplox(...entry('Canal Z [CL]', urls[3] as string)),
      ],
      noTable,
      undefined,
      { health: updateHealth(urls, new Map(urls.map((url) => [url, live]))), probedAt: 'x' },
    );

    expect(channels[0]?.sources).toEqual(['https://a.example/z.m3u8', 'https://i.example/1080.m3u8', 'https://i.example/480.m3u8', 'https://i.example/geo.m3u8']);
  });

  it('never loses a Source or a Channel, whatever each one answered', () => {
    const urls = Object.values(URLS);
    const everyoneFails = probe(Object.fromEntries(urls.map((url) => [url, down])), Object.fromEntries(urls.map((url) => [url, 9])));
    const withProbe = mergeChile([origin()], noTable, undefined, everyoneFails);
    const without = mergeChile([origin()], noTable);

    expect(withProbe.channels).toHaveLength(1);
    expect([...(withProbe.channels[0]?.sources ?? [])].sort()).toEqual([...(without.channels[0]?.sources ?? [])].sort());
    expect(withProbe.report).toMatchObject({ fuentes: 6, fuentesDistintas: 6 });
  });

  it('writes what each Source answered in the report, with the streaks the next run will read', () => {
    const result = probe({ [URLS.answers]: { estado: 'ok', cors: true }, [URLS.failing]: down }, { [URLS.failing]: 2 });
    const { report } = mergeChile([origin()], noTable, undefined, result);

    expect(report.fuentesProbadas?.[URLS.failing]).toEqual({ estado: 'falla', fallasSeguidas: 3, cors: false });
    expect(report.fuentesProbadas?.[URLS.answers]).toEqual({ estado: 'ok', fallasSeguidas: 0, cors: true });
    expect(report.prueba).toMatchObject({ fuentes: 6, ok: 1, falla: 1, fallando: 1, sinProbar: 4, conCors: 1, probadoEn: '2026-12-09T07:00:00.000Z' });
    expect(report.prueba?.desde).toMatch(/fuera de Chile/);
    expect(parsePreviousReport(JSON.stringify(report)).failures).toEqual({ [URLS.failing]: 3 });
  });

  it('lists the Channels with no live Source in the report, and keeps them in the Lista', () => {
    const { channels, report } = mergeChile([origin()], noTable, undefined, probe({}));

    expect(channels).toHaveLength(1);
    expect(report.prueba?.canalesSinFuenteViva).toEqual(['canal x [cl]']);
  });

  it('has no probe section when nothing was probed', () => {
    const { report } = mergeChile([origin()], noTable);

    expect(report.prueba).toBeUndefined();
    expect(report.fuentesProbadas).toBeUndefined();
  });
});

describe('writeChileM3u with a probe', () => {
  const urls = ['https://a.example/1.m3u8', 'https://a.example/2.m3u8'];
  const { channels } = mergeChile([alplox(...entry('Mega (1) [CL]', urls[0] as string), ...entry('Mega (2) [CL]', urls[1] as string))], noTable);
  const health = updateHealth(urls, new Map([[urls[0] as string, { estado: 'ok' as const, cors: true }]]));

  it('marks with verteles-cors the Sources the web page can read, and only those', () => {
    const lines = writeChileM3u(channels, health).split('\n');

    expect(lines[1]).toBe('#EXTINF:-1 tvg-id="mega [cl]" tvg-chno="1" verteles-cors="1",Mega [CL]');
    expect(lines[3]).toBe('#EXTINF:-1 tvg-id="mega [cl]" tvg-chno="1",Mega [CL]');
  });

  it('is imported as before: the importer ignores the attribute', () => {
    const imported = importPlaylist(writeChileM3u(channels, health), { country: 'CL' });

    expect(imported.map((c) => [c.key, c.number, c.sources])).toEqual([['mega [cl]', 1, urls]]);
  });
});

describe('the report by origin', () => {
  const origins = (): ChileOrigin[] => [
    { ...alplox(...entry('Uno [CL]', 'https://a.example/1.m3u8'), ...entry('Dos [CL]', 'https://a.example/2.m3u8')), license: 'Unlicense' },
    {
      ...iptvOrg(...entry('Uno (720p)', 'https://a.example/1.m3u8'), ...entry('Uno (480p)', 'https://i.example/1.m3u8'), ...entry('Tres (720p)', 'https://i.example/3.m3u8')),
      license: 'Unlicense',
      stale: true,
      downloadedAt: '2026-12-01T07:00:00.000Z',
      error: 'HTTP 503',
    },
    { ...freeTv(...entry('Cuatro', 'https://f.example/4.m3u8', ' group-title="Chile"')), active: false, license: 'sin licencia encontrada' },
  ];

  it('counts the Channels and the Sources each Lista brought, in priority order', () => {
    const { report } = mergeChile(origins(), noTable);

    expect(report.origenes.map((o) => [o.id, o.canales, o.fuentes])).toEqual([
      ['alplox', 2, 2],
      ['iptv-org', 2, 2],
      ['free-tv', 0, 0],
    ]);
  });

  it('marks the Lista that came from an old copy, with when and why, and carries every licence', () => {
    const { report } = mergeChile(origins(), noTable);

    expect(report.origenes[0]).toMatchObject({ copiaVieja: false, descargadoEn: null, error: null, licencia: 'Unlicense', activa: true });
    expect(report.origenes[1]).toMatchObject({ copiaVieja: true, descargadoEn: '2026-12-01T07:00:00.000Z', error: 'HTTP 503' });
    expect(report.origenes[2]).toMatchObject({ activa: false, licencia: 'sin licencia encontrada' });
  });

  it('leaves out of the Lista what an inactive origin carries', () => {
    const { channels } = mergeChile(origins(), noTable);

    expect(channels.map((c) => c.name)).toEqual(['Uno', 'Dos', 'Tres']);
  });
});
