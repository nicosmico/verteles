import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  assignNumbers,
  formatChileNumbering,
  isPaySignal,
  parseChileNumbering,
  PRINCIPAL_KEYS,
  seedChileNumbering,
  type ChileNumbering,
} from './chileNumbering';
import { mergeChile, parseChileTable, writeChileM3u, type ChileOrigin } from './chileMerge';
import { importPlaylist } from './importPlaylist';

const channel = (key: string) => ({ key });
const keys = (list: { key: string; number: number }[]) => list.map((c) => [c.number, c.key]);
const numbering = (siguiente: number, numeros: Record<string, number>): ChileNumbering => ({ siguiente, numeros });

describe('assignNumbers', () => {
  it('keeps the numbers a Channel already has', () => {
    const { channels } = assignNumbers([channel('a'), channel('b')], numbering(8, { a: 5, b: 7 }));

    expect(keys(channels)).toEqual([
      [5, 'a'],
      [7, 'b'],
    ]);
  });

  it('gives a new Channel the next number, goes last, and advances it', () => {
    const result = assignNumbers([channel('new1'), channel('a'), channel('new2')], numbering(3, { a: 1 }));

    expect(keys(result.channels)).toEqual([
      [1, 'a'],
      [3, 'new1'],
      [4, 'new2'],
    ]);
    expect(result.numbering).toEqual(numbering(5, { a: 1, new1: 3, new2: 4 }));
  });

  it('numbers from 1 when there is no numbering yet', () => {
    const { channels, numbering: next } = assignNumbers([channel('a'), channel('b')], numbering(1, {}));

    expect(keys(channels)).toEqual([
      [1, 'a'],
      [2, 'b'],
    ]);
    expect(next.siguiente).toBe(3);
  });

  it('puts the Channels in number order, whatever the order they come in', () => {
    const { channels } = assignNumbers([channel('c'), channel('a'), channel('b')], numbering(4, { a: 1, b: 2, c: 3 }));

    expect(channels.map((c) => c.key)).toEqual(['a', 'b', 'c']);
  });

  it('reserves the number of a Channel that disappears, leaving a gap and moving no one', () => {
    const before = numbering(4, { a: 1, b: 2, c: 3 });

    const { channels, numbering: after } = assignNumbers([channel('a'), channel('c')], before);

    expect(keys(channels)).toEqual([
      [1, 'a'],
      [3, 'c'],
    ]);
    expect(after).toEqual(before);
  });

  it('never gives a reserved number to a new Channel', () => {
    const { channels } = assignNumbers([channel('a'), channel('new')], numbering(4, { a: 1, b: 2, c: 3 }));

    expect(keys(channels)).toEqual([
      [1, 'a'],
      [4, 'new'],
    ]);
  });

  it('gives a Channel that comes back the number it had', () => {
    const away = assignNumbers([channel('a')], numbering(3, { a: 1, b: 2 }));
    const back = assignNumbers([channel('a'), channel('b')], away.numbering);

    expect(keys(back.channels)).toEqual([
      [1, 'a'],
      [2, 'b'],
    ]);
    expect(back.numbering.siguiente).toBe(3);
  });

  it('does not change the numbering it is given', () => {
    const before = numbering(2, { a: 1 });

    assignNumbers([channel('a'), channel('b')], before);

    expect(before).toEqual(numbering(2, { a: 1 }));
  });
});

describe('parseChileNumbering', () => {
  it('reads siguiente and the numbers', () => {
    expect(parseChileNumbering('{"siguiente": 3, "numeros": {"a [cl]": 1, "b [cl]": 2}}')).toEqual(numbering(3, { 'a [cl]': 1, 'b [cl]': 2 }));
  });

  it('rejects a file that is not a numbering', () => {
    expect(() => parseChileNumbering('[]')).toThrow(/siguiente/);
    expect(() => parseChileNumbering('{"siguiente": 0, "numeros": {}}')).toThrow(/siguiente/);
    expect(() => parseChileNumbering('{"siguiente": 2, "numeros": []}')).toThrow(/numeros/);
    expect(() => parseChileNumbering('{"siguiente": 2, "numeros": {"a": 0}}')).toThrow(/"a"/);
    expect(() => parseChileNumbering('{"siguiente": 2, "numeros": {"a": 1.5}}')).toThrow(/"a"/);
  });

  it('rejects a number that two Channels share', () => {
    expect(() => parseChileNumbering('{"siguiente": 3, "numeros": {"a": 1, "b": 1}}')).toThrow(/1/);
  });

  it('rejects a siguiente that would reuse a number', () => {
    expect(() => parseChileNumbering('{"siguiente": 2, "numeros": {"a": 1, "b": 2}}')).toThrow(/siguiente/);
  });
});

describe('formatChileNumbering', () => {
  it('writes one Channel per line, in number order, ready for a clean commit diff', () => {
    const text = formatChileNumbering(numbering(4, { b: 2, c: 3, a: 1 }));

    expect(text).toBe('{\n  "siguiente": 4,\n  "numeros": {\n    "a": 1,\n    "b": 2,\n    "c": 3\n  }\n}\n');
    expect(parseChileNumbering(text)).toEqual(numbering(4, { a: 1, b: 2, c: 3 }));
  });
});

describe('isPaySignal', () => {
  it('knows the international pay brands of Latin America', () => {
    for (const name of [
      'Disney Channel Latin America South',
      'ESPN 3 Latin America',
      'TNT Sports (Chile)',
      'Cartoon Network Latin America South Pacific',
      'Discovery Kids Latin America Chile',
      'Nickelodeon Latin America',
      'DSports 2',
      'Tooncast',
      'Cinecanal Pacific',
      'Star Channel (Chile)',
    ]) {
      expect(isPaySignal(name), name).toBe(true);
    }
  });

  it('does not take a Chilean Channel for one', () => {
    for (const name of ['13 Kids', 'Chilevisión Deportes', 'Canal 13', 'Radio Pacífico', 'Telecanal', 'UCV TV', 'Canal Discoveryland']) {
      expect(isPaySignal(name), name).toBe(false);
    }
  });
});

describe('seedChileNumbering', () => {
  const entry = (key: string, name: string, origin: string) => ({ key, name, origin });
  const options = { principals: ['p2', 'p1'], curatedOrigin: 'alplox' };

  it('numbers the principals first in the approved order, then the rest of the curated Lista, then the new ones, then the pay signals', () => {
    const seeded = seedChileNumbering(
      [
        entry('a1', 'Uno', 'alplox'),
        entry('p1', 'Principal 1', 'alplox'),
        entry('pay', 'ESPN Latin America', 'iptv-org'),
        entry('a2', 'Dos', 'alplox'),
        entry('n1', 'Nuevo', 'iptv-org'),
        entry('p2', 'Principal 2', 'free-tv'),
        entry('n2', 'Otro nuevo', 'free-tv'),
      ],
      options,
    );

    expect(seeded).toEqual(numbering(8, { p2: 1, p1: 2, a1: 3, a2: 4, n1: 5, n2: 6, pay: 7 }));
  });

  it('refuses to seed when a principal is missing, so the order is never silently shifted', () => {
    expect(() => seedChileNumbering([entry('p1', 'Principal 1', 'alplox')], options)).toThrow(/p2/);
  });
});

describe('the approved order, with the real Listas', () => {
  const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
  const origins: ChileOrigin[] = [
    { id: 'alplox', priority: 1, filter: 'country-tag', text: read('./fixtures/alplox-2026-11-26.m3u') },
    { id: 'iptv-org', priority: 2, filter: 'all', text: read('./fixtures/chile/iptv-org-cl-2026-12-09.m3u') },
    { id: 'free-tv', priority: 3, filter: 'chile-group', text: read('./fixtures/chile/free-tv-chile-2026-12-09.m3u8') },
  ];
  const table = parseChileTable(read('../../../data/chile/canales.json'));
  const merged = mergeChile(origins, table).channels;
  const seed = seedChileNumbering(merged, { principals: PRINCIPAL_KEYS, curatedOrigin: 'alplox' });
  const nameOf = new Map(merged.map((c) => [c.key, c.name]));
  const namesByNumber = (numbers: ChileNumbering) =>
    Object.entries(numbers.numeros)
      .sort(([, a], [, b]) => a - b)
      .map(([key]) => nameOf.get(key));

  it('numbers the 26 principals as the owner approved (09-12-2026)', () => {
    expect(namesByNumber(seed).slice(0, 26)).toEqual([
      'Canal 13', 'Mega', 'Chilevisión', 'TVN', 'La Red', 'TV+', 'Telecanal', 'UCV TV', '24 Horas', 'T13 En Vivo', 'Meganoticias', 'CHV Noticias', 'CNN Chile',
      'NTV', 'TV Senado', 'UChile TV', 'TV Chile', '13 Prime', '13 Cultura', '13 Entretención', '13 Teleseries', 'Mega 2', 'Mega Ficción', 'Deportes13',
      'Chilevisión Deportes', 'TVN 3',
    ]);
  });

  it('follows with the rest of Alplox in its order, then the others, with the pay signals last', () => {
    const names = namesByNumber(seed);
    const principals = new Set(PRINCIPAL_KEYS);
    const alplox = merged.filter((c) => c.origin === 'alplox' && !principals.has(c.key)).map((c) => c.name);

    expect(names.slice(26, 26 + alplox.length)).toEqual(alplox);
    const rest = names.slice(26 + alplox.length);
    const firstPay = rest.findIndex((name) => isPaySignal(name ?? ''));
    expect(firstPay).toBeGreaterThan(0);
    expect(rest.slice(firstPay).every((name) => isPaySignal(name ?? ''))).toBe(true);
  });

  it('numbers every Channel once, with no gap, and leaves siguiente after the last', () => {
    expect(Object.keys(seed.numeros)).toHaveLength(merged.length);
    expect(Object.values(seed.numeros).sort((a, b) => a - b)).toEqual(merged.map((_, i) => i + 1));
    expect(seed.siguiente).toBe(merged.length + 1);
  });

  it('is what data/chile/numeracion.json starts with, and merging with it changes no number', () => {
    const committed = parseChileNumbering(read('../../../data/chile/numeracion.json'));

    for (const [key, number] of Object.entries(seed.numeros)) expect(committed.numeros[key], key).toBe(number);
    const result = mergeChile(origins, table, committed);
    expect(result.numbering).toEqual(committed);
    expect(result.channels.map((c) => c.number)).toEqual([...result.channels.map((c) => c.number)].sort((a, b) => a - b));
  });

  it('writes tvg-chno that the importer reads back as the same numbers and order', () => {
    const result = mergeChile(origins, table, seed);

    const text = writeChileM3u(result.channels);

    expect(text).toContain('tvg-chno="1"');
    expect(importPlaylist(text, { country: 'CL' }).map((c) => [c.number, c.key])).toEqual(result.channels.map((c) => [c.number, c.key]));
  });
});
