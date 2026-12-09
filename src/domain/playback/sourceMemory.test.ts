import { describe, expect, it } from 'vitest';
import { createSourceMemory, MAX_REMEMBERED } from './sourceMemory';

const A = 'https://a/tvn.m3u8';
const B = 'https://b/tvn.m3u8';
const C = 'https://c/tvn.m3u8';
const SOURCES = [A, B, C];

function setup(stored?: unknown) {
  const saves: unknown[] = [];
  const memory = createSourceMemory({ save: (record) => saves.push(record) });
  if (stored !== undefined) memory.load(stored);
  return { memory, saves };
}

describe('sourceMemory', () => {
  it('keeps the Sources in their order when nothing is remembered', () => {
    const { memory } = setup();
    expect(memory.order('lista\ntvn', SOURCES)).toEqual(SOURCES);
  });

  it('puts the remembered Source first and leaves the rest in their usual order', () => {
    const { memory } = setup();
    memory.played('lista\ntvn', SOURCES, C);
    expect(memory.order('lista\ntvn', SOURCES)).toEqual([C, A, B]);
  });

  it('ignores a remembered Source that the Channel no longer has', () => {
    const { memory } = setup();
    memory.played('lista\ntvn', SOURCES, C);
    expect(memory.order('lista\ntvn', [A, B])).toEqual([A, B]);
  });

  it('forgets a remembered Source when it fails', () => {
    const { memory, saves } = setup();
    memory.played('lista\ntvn', SOURCES, C);
    memory.failed('lista\ntvn', C);
    expect(memory.order('lista\ntvn', SOURCES)).toEqual(SOURCES);
    expect(saves).toHaveLength(2);
  });

  it('does not forget the remembered Source when another Source fails', () => {
    const { memory, saves } = setup();
    memory.played('lista\ntvn', SOURCES, C);
    memory.failed('lista\ntvn', A);
    expect(memory.order('lista\ntvn', SOURCES)).toEqual([C, A, B]);
    expect(saves).toHaveLength(1);
  });

  it('writes only when something changes', () => {
    const { memory, saves } = setup();
    memory.played('lista\ntvn', SOURCES, C);
    memory.played('lista\ntvn', SOURCES, C);
    memory.failed('lista\ntvn', A);
    memory.failed('otra\nmega', A);
    expect(saves).toHaveLength(1);
    memory.played('lista\ntvn', SOURCES, B);
    expect(saves).toHaveLength(2);
  });

  it('does not write when the Channel plays on its first Source and nothing was remembered', () => {
    const { memory, saves } = setup();
    memory.played('lista\ntvn', SOURCES, A);
    expect(saves).toHaveLength(0);
  });

  it('lets go of a remembered Source when the first Source plays again', () => {
    const { memory, saves } = setup();
    memory.played('lista\ntvn', SOURCES, C);
    memory.played('lista\ntvn', SOURCES, A);
    expect(memory.order('lista\ntvn', SOURCES)).toEqual(SOURCES);
    expect(saves).toHaveLength(2);
  });

  it('keeps each Lista apart: the same Identidad de canal in two Listas does not mix', () => {
    const { memory } = setup();
    memory.played('uno\ntvn', SOURCES, C);
    expect(memory.order('dos\ntvn', SOURCES)).toEqual(SOURCES);
    memory.played('dos\ntvn', SOURCES, B);
    expect(memory.order('uno\ntvn', SOURCES)).toEqual([C, A, B]);
    expect(memory.order('dos\ntvn', SOURCES)).toEqual([B, A, C]);
  });

  it('keeps only the most recent ones when it passes the cap', () => {
    const { memory, saves } = setup();
    const sources = ['https://x/0.m3u8', 'https://x/1.m3u8'];
    for (let i = 0; i < MAX_REMEMBERED + 1; i++) memory.played(`lista\nc${i}`, sources, sources[1]!);
    expect(memory.order('lista\nc0', sources)).toEqual(sources);
    expect(memory.order('lista\nc1', sources)).toEqual([sources[1], sources[0]]);
    expect(memory.order(`lista\nc${MAX_REMEMBERED}`, sources)).toEqual([sources[1], sources[0]]);
    expect((saves.at(-1) as unknown[]).length).toBe(MAX_REMEMBERED);
  });

  it('saves a record that loads back the same', () => {
    const first = setup();
    first.memory.played('lista\ntvn', SOURCES, C);
    const again = setup(first.saves.at(-1));
    expect(again.memory.order('lista\ntvn', SOURCES)).toEqual([C, A, B]);
    expect(again.saves).toHaveLength(0);
  });

  it.each([
    ['nothing', undefined],
    ['null', null],
    ['text', 'garbage'],
    ['an object', { a: 1 }],
    ['entries of the wrong shape', [1, 'x', ['only-one'], [1, 2], null]],
  ])('ignores a damaged record (%s)', (_, stored) => {
    const { memory, saves } = setup(stored);
    expect(memory.order('lista\ntvn', SOURCES)).toEqual(SOURCES);
    expect(saves).toHaveLength(0);
  });

  it('keeps the good entries of a half-damaged record', () => {
    const { memory } = setup([null, ['lista\ntvn', C], ['x']]);
    expect(memory.order('lista\ntvn', SOURCES)).toEqual([C, A, B]);
  });

  it('trims a record that is over the cap when it loads, dropping the oldest', () => {
    const stored = Array.from({ length: MAX_REMEMBERED + 50 }, (_, i) => [`lista\nc${i}`, `https://x/${i}.m3u8`]);
    const { memory } = setup(stored);
    expect(memory.order('lista\nc0', ['https://x/1.m3u8', 'https://x/0.m3u8'])).toEqual(['https://x/1.m3u8', 'https://x/0.m3u8']);
    expect(memory.order('lista\nc249', ['https://x/0.m3u8', 'https://x/249.m3u8'])).toEqual(['https://x/249.m3u8', 'https://x/0.m3u8']);
  });
});
