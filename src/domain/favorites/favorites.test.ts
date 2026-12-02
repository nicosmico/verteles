import { describe, expect, it } from 'vitest';
import type { Channel } from '../playlist/channel';
import {
  channelRef,
  countListFavorites,
  isFavorite,
  readFavorites,
  removeListFavorites,
  resolveFavorites,
  toggleFavorite,
  updateCopies,
  type Favorite,
} from './favorites';

const channel = (number: number, key: string, extra: Partial<Channel> = {}): Channel => ({
  key,
  number,
  name: key.toUpperCase(),
  logo: null,
  group: null,
  country: 'CL',
  sources: [`https://example.com/${number}.m3u8`],
  ...extra,
});
const lista = [channel(1, 'a'), channel(2, 'b'), channel(3, 'c'), channel(4, 'd')];
const names = (id: string) => ({ chile: 'Chile', mia: 'Mi lista' })[id] ?? '';
const mark = (favorites: Favorite[], listId: string, ...keys: string[]) =>
  keys.reduce((all, key) => toggleFavorite(all, listId, lista.find((c) => c.key === key) ?? channel(9, key)), favorites);

describe('Favoritos', () => {
  it('adds a Channel at the end, in the order it was marked', () => {
    expect(mark([], 'chile', 'c', 'a').map((f) => f.key)).toEqual(['c', 'a']);
  });

  it('removes a Channel that was already a Favorito', () => {
    expect(mark(mark([], 'chile', 'c', 'a', 'd'), 'chile', 'a').map((f) => f.key)).toEqual(['c', 'd']);
  });

  it('is keyed by Lista and Channel: the same Channel in two Listas makes two Favoritos', () => {
    const both = mark(mark([], 'chile', 'a'), 'mia', 'a');

    expect(both).toHaveLength(2);
    expect(isFavorite(both, 'chile', 'a')).toBe(true);
    expect(isFavorite(both, 'mia', 'a')).toBe(true);
    expect(isFavorite(both, 'otra', 'a')).toBe(false);
    // Unmarking it in one Lista leaves the other.
    expect(mark(both, 'chile', 'a').map((f) => f.listId)).toEqual(['mia']);
  });

  it('keeps a minimal copy of the Channel, not the whole Lista', () => {
    const [saved] = mark([], 'chile', 'a');

    expect(saved?.copy).toEqual({ name: 'A', logo: null, group: null, sources: ['https://example.com/1.m3u8'] });
    expect(JSON.stringify(saved).length).toBeLessThan(300);
  });
});

describe('Favoritos resueltos', () => {
  it('resolves from their copy in marking order, numbered from 1 and naming their Lista', () => {
    const favorites = resolveFavorites(mark(mark([], 'chile', 'c'), 'mia', 'a'), names);

    expect(favorites.map((f) => [f.number, f.key, f.listId, f.listName])).toEqual([
      [1, 'c', 'chile', 'Chile'],
      [2, 'a', 'mia', 'Mi lista'],
    ]);
    expect(favorites[0]?.sources).toEqual(lista[2]?.sources);
  });

  it('resolves a Favorito of a Lista that is not loaded, with no Lista at hand', () => {
    const saved = mark([], 'mia', 'b');

    expect(resolveFavorites(saved, names)[0]).toMatchObject({ key: 'b', name: 'B', listId: 'mia', sources: ['https://example.com/2.m3u8'] });
  });

  it('skips a Favorito without copy, keeping the numbering continuous', () => {
    const saved: Favorite[] = [...mark([], 'chile', 'c'), { listId: 'chile', key: 'old', copy: null }, ...mark([], 'chile', 'a')];

    expect(resolveFavorites(saved, names).map((f) => [f.number, f.key])).toEqual([
      [1, 'c'],
      [2, 'a'],
    ]);
    expect(saved).toHaveLength(3);
  });
});

describe('copia de un Favorito', () => {
  it('is updated when the Channel shows up in its Lista, and only in that Lista', () => {
    const saved = mark(mark([], 'chile', 'a'), 'mia', 'a');
    const renamed = [channel(1, 'a', { name: 'A nuevo', logo: 'https://x/a.png', group: 'news', sources: ['https://new/1.m3u8'] })];

    const updated = updateCopies(saved, 'chile', renamed);

    expect(updated[0]?.copy).toEqual({ name: 'A nuevo', logo: 'https://x/a.png', group: 'news', sources: ['https://new/1.m3u8'] });
    expect(updated[1]).toBe(saved[1]);
  });

  it('completes a Favorito that had only its key', () => {
    const saved: Favorite[] = [{ listId: 'chile', key: 'b', copy: null }];

    expect(updateCopies(saved, 'chile', lista)[0]?.copy?.name).toBe('B');
  });

  it('returns the same array when nothing changed, so nothing is written', () => {
    const saved = mark([], 'chile', 'a', 'b');

    expect(updateCopies(saved, 'chile', lista)).toBe(saved);
    expect(updateCopies(saved, 'mia', lista)).toBe(saved);
  });

  it('ignores the query string and fragment of Sources, so rotating tokens do not rewrite the copy', () => {
    const saved = updateCopies([{ listId: 'chile', key: 'a', copy: null }], 'chile', [channel(1, 'a', { sources: ['https://s/1.m3u8?token=old#x'] })]);

    expect(updateCopies(saved, 'chile', [channel(1, 'a', { sources: ['https://s/1.m3u8?token=new'] })])).toBe(saved);
    expect(updateCopies(saved, 'chile', [channel(1, 'a', { sources: ['https://other/1.m3u8?token=new'] })])).not.toBe(saved);
  });

  it('keeps the copy of a Channel the Lista no longer brings', () => {
    const saved = mark([], 'chile', 'a');

    expect(updateCopies(saved, 'chile', [channel(1, 'z')])).toBe(saved);
  });
});

describe('Favoritos de una Lista eliminada', () => {
  it("counts and removes only that Lista's Favoritos, and says how many there were", () => {
    const saved = mark(mark([], 'chile', 'a', 'b'), 'mia', 'a');

    expect(countListFavorites(saved, 'chile')).toBe(2);
    const result = removeListFavorites(saved, 'chile');

    expect(result.removed).toBe(2);
    expect(result.favorites.map((f) => [f.listId, f.key])).toEqual([['mia', 'a']]);
    expect(removeListFavorites(saved, 'otra')).toEqual({ favorites: saved, removed: 0 });
  });
});

describe('lectura de lo guardado', () => {
  it('migrates the fase 2 keys to the Lista they belonged to, without copy', () => {
    expect(readFavorites(['a', 'b'], 'chile')).toEqual([
      { listId: 'chile', key: 'a', copy: null },
      { listId: 'chile', key: 'b', copy: null },
    ]);
  });

  it('reads what it saved', () => {
    const saved = mark(mark([], 'chile', 'a'), 'mia', 'b');

    expect(readFavorites(JSON.parse(JSON.stringify(saved)), 'chile')).toEqual(saved);
  });

  it('tolerates anything missing or damaged, and repeats', () => {
    expect(readFavorites(undefined, 'chile')).toEqual([]);
    expect(readFavorites('a', 'chile')).toEqual([]);
    expect(readFavorites([7, null, { listId: 'chile' }, 'a', 'a', { listId: 'x', key: 'k', copy: { name: 1 } }], 'chile')).toEqual([
      { listId: 'chile', key: 'a', copy: null },
      { listId: 'x', key: 'k', copy: null },
    ]);
  });
});

describe('identidad de un Canal en pantalla', () => {
  it('tells the same Channel apart across Listas', () => {
    expect(channelRef('chile', 'a')).not.toBe(channelRef('mia', 'a'));
    expect(channelRef('chile', 'a')).toBe(channelRef('chile', 'a'));
  });
});
