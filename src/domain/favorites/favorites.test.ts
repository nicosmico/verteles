import { describe, expect, it } from 'vitest';
import type { Channel } from '../playlist/channel';
import { resolveFavorites, toggleFavorite } from './favorites';

const channel = (number: number, key: string): Channel => ({
  key,
  number,
  name: key.toUpperCase(),
  logo: null,
  group: null,
  country: 'CL',
  sources: [`https://example.com/${number}.m3u8`],
});
const lista = [channel(1, 'a'), channel(2, 'b'), channel(3, 'c'), channel(4, 'd')];

describe('Favoritos', () => {
  it('adds a Channel at the end, in the order it was marked', () => {
    expect(toggleFavorite(toggleFavorite([], 'c'), 'a')).toEqual(['c', 'a']);
  });

  it('removes a Channel that was already a Favorito', () => {
    expect(toggleFavorite(['c', 'a', 'd'], 'a')).toEqual(['c', 'd']);
  });

  it('resolves against the Lista in the order they were marked, numbered from 1', () => {
    const favorites = resolveFavorites(['c', 'a'], lista);

    expect(favorites.map((f) => [f.number, f.key])).toEqual([
      [1, 'c'],
      [2, 'a'],
    ]);
    expect(favorites[0]?.sources).toEqual(lista[2]?.sources);
  });

  it('skips a Favorito that is no longer in the Lista, keeping the numbering continuous', () => {
    expect(resolveFavorites(['c', 'gone', 'a'], lista).map((f) => [f.number, f.key])).toEqual([
      [1, 'c'],
      [2, 'a'],
    ]);
  });
});
