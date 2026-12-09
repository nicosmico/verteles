import { describe, expect, it } from 'vitest';
import { healthGroup, parsePreviousReport, summarizeProbe, updateHealth, type ProbeOutcome } from './chileProbe';

const outcomes = (entries: Record<string, ProbeOutcome>) => new Map(Object.entries(entries));
const ok: ProbeOutcome = { estado: 'ok', cors: false };

describe('updateHealth', () => {
  it('adds a failure to the streak of the previous report', () => {
    const health = updateHealth(['a', 'b'], outcomes({ a: { estado: 'falla', cors: false }, b: { estado: 'falla', cors: false } }), { a: 2 });

    expect(health['a']).toMatchObject({ estado: 'falla', fallasSeguidas: 3 });
    expect(health['b']).toMatchObject({ estado: 'falla', fallasSeguidas: 1 });
  });

  it('starts the streak over when the Source answers again', () => {
    const health = updateHealth(['a'], outcomes({ a: ok }), { a: 5 });

    expect(health['a']).toEqual({ estado: 'ok', fallasSeguidas: 0, cors: false });
  });

  it('does not hold a country block against the Source: the streak starts over and nothing is counted', () => {
    const health = updateHealth(['a'], outcomes({ a: { estado: 'geo', cors: true } }), { a: 2 });

    expect(health['a']).toEqual({ estado: 'geo', fallasSeguidas: 0, cors: false });
  });

  it('keeps the streak of a Source the probe did not reach', () => {
    const health = updateHealth(['a', 'b'], outcomes({}), { a: 4 });

    expect(health['a']).toEqual({ estado: 'sin probar', fallasSeguidas: 4, cors: false });
    expect(health['b']).toEqual({ estado: 'sin probar', fallasSeguidas: 0, cors: false });
  });

  it('records whether the web page could read the Source, only for one that answered', () => {
    const health = updateHealth(['a', 'b', 'c'], outcomes({ a: { estado: 'ok', cors: true }, b: { estado: 'ok', cors: false }, c: { estado: 'falla', cors: true } }));

    expect([health['a']?.cors, health['b']?.cors, health['c']?.cors]).toEqual([true, false, false]);
  });
});

describe('healthGroup', () => {
  const health = (estado: 'ok' | 'geo' | 'falla' | 'sin probar', fallasSeguidas = 0) => ({ estado, fallasSeguidas, cors: false });

  it('puts the ones that answered first, the unknown next and the ones that fail for good last', () => {
    expect(healthGroup(health('ok'))).toBe(0);
    expect(healthGroup(health('geo'))).toBe(1);
    expect(healthGroup(health('sin probar'))).toBe(1);
    expect(healthGroup(undefined)).toBe(1);
    expect(healthGroup(health('falla', 3))).toBe(2);
  });

  it('sends a Source to the end only after 3 failures in a row', () => {
    expect(healthGroup(health('falla', 1))).toBe(1);
    expect(healthGroup(health('falla', 2))).toBe(1);
    expect(healthGroup(health('falla', 3))).toBe(2);
    expect(healthGroup(health('sin probar', 3))).toBe(2);
  });
});

describe('parsePreviousReport', () => {
  it('reads the streaks and the dates of the last good copies', () => {
    const text = JSON.stringify({
      fuentesProbadas: { 'https://a/1.m3u8': { estado: 'falla', fallasSeguidas: 2, cors: false }, 'https://a/2.m3u8': { estado: 'ok', fallasSeguidas: 0, cors: true } },
      origenes: [{ id: 'alplox', descargadoEn: '2026-12-08T07:00:00.000Z' }],
      canales: 261,
    });

    expect(parsePreviousReport(text)).toEqual({ failures: { 'https://a/1.m3u8': 2 }, downloadedAt: { alplox: '2026-12-08T07:00:00.000Z' }, channels: 261 });
  });

  it('gives an empty result for no report, a damaged one or one from before the probe', () => {
    const none = { failures: {}, downloadedAt: {}, channels: null };

    expect(parsePreviousReport(null)).toEqual(none);
    expect(parsePreviousReport('')).toEqual(none);
    expect(parsePreviousReport('{not json')).toEqual(none);
    expect(parsePreviousReport('null')).toEqual(none);
  });

  it('reads the Channel count even from a report that has no probe, and ignores one that is not a count', () => {
    expect(parsePreviousReport('{"canales": 3}')).toEqual({ failures: {}, downloadedAt: {}, channels: 3 });
    expect(parsePreviousReport('{"canales": "3"}').channels).toBeNull();
    expect(parsePreviousReport('{"canales": -1}').channels).toBeNull();
    expect(parsePreviousReport('{"canales": 2.5}').channels).toBeNull();
  });

  it('ignores a streak that is not a positive whole number', () => {
    const text = JSON.stringify({ fuentesProbadas: { a: { fallasSeguidas: -1 }, b: { fallasSeguidas: 'x' }, c: { fallasSeguidas: 1.5 }, d: null } });

    expect(parsePreviousReport(text).failures).toEqual({});
  });
});

describe('summarizeProbe', () => {
  it('counts each state, says where the probe ran and lists the Channels with no live Source', () => {
    const health = {
      'https://a/1': { estado: 'ok' as const, fallasSeguidas: 0, cors: true },
      'https://a/2': { estado: 'geo' as const, fallasSeguidas: 0, cors: false },
      'https://a/3': { estado: 'falla' as const, fallasSeguidas: 3, cors: false },
      'https://a/4': { estado: 'falla' as const, fallasSeguidas: 1, cors: false },
      'https://a/5': { estado: 'sin probar' as const, fallasSeguidas: 0, cors: false },
    };
    const channels = [
      { key: 'uno [cl]', sources: ['https://a/1', 'https://a/3'] },
      { key: 'dos [cl]', sources: ['https://a/2', 'https://a/4'] },
      { key: 'tres [cl]', sources: ['https://a/5'] },
    ];

    const summary = summarizeProbe(health, channels, '2026-12-09T07:00:00.000Z');

    expect(summary).toMatchObject({ fuentes: 5, ok: 1, geo: 1, falla: 2, fallando: 1, sinProbar: 1, conCors: 1, probadoEn: '2026-12-09T07:00:00.000Z' });
    expect(summary.canalesSinFuenteViva).toEqual(['dos [cl]', 'tres [cl]']);
    expect(summary.desde).toMatch(/fuera de Chile/);
  });
});
