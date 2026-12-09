import { describe, expect, it } from 'vitest';
import type { Channel } from '../playlist/channel';
import { zapIndex } from './zap';
import { ALL_CHANNELS, readZapScope, scopeChannels } from './zapScope';

const channel = (number: number, key: string, group: string | null): Channel => ({
  key,
  number,
  name: key.toUpperCase(),
  logo: null,
  group,
  country: 'CL',
  sources: [`https://example.com/${number}.m3u8`],
});
const lista = [channel(1, 'a', 'news'), channel(2, 'b', 'music'), channel(3, 'c', 'news'), channel(4, 'd', null)];

describe('alcance del Zapping', () => {
  it('Todos walks the whole Lista', () => {
    expect(scopeChannels(ALL_CHANNELS, lista, []).map((c) => c.key)).toEqual(['a', 'b', 'c', 'd']);
  });

  it('a Grupo walks only its Channels, keeping their Números de canal', () => {
    expect(scopeChannels({ list: 'chile', group: 'news' }, lista, []).map((c) => [c.number, c.key])).toEqual([
      [1, 'a'],
      [3, 'c'],
    ]);
  });

  it('walks a Lista with gaps in its Números de canal by position', () => {
    const sparse = [channel(1, 'a', 'news'), channel(9, 'b', 'news'), channel(40, 'c', 'music')];

    const walked = scopeChannels(ALL_CHANNELS, sparse, []);

    expect(walked.map((c) => c.number)).toEqual([1, 9, 40]);
    expect(zapIndex({ count: walked.length, from: 1, step: 1 })).toBe(2);
    expect(zapIndex({ count: walked.length, from: 2, step: 1 })).toBe(0);
    expect(scopeChannels({ list: 'chile', group: 'news' }, sparse, []).map((c) => c.number)).toEqual([1, 9]);
  });

  it('Favoritos walks the Favoritos in marking order, whatever Lista they come from', () => {
    const favorites = [
      { ...channel(1, 'c', null), listId: 'chile', listName: 'Chile' },
      { ...channel(2, 'z', null), listId: 'mia', listName: 'Mi lista' },
    ];

    expect(scopeChannels({ list: 'favorites' }, lista, favorites).map((c) => [c.number, c.key])).toEqual([
      [1, 'c'],
      [2, 'z'],
    ]);
    // Without the Lista loaded there is still somewhere to zap.
    expect(scopeChannels({ list: 'favorites' }, [], favorites)).toHaveLength(2);
  });

  it('a Grupo no longer in the Lista walks nothing', () => {
    expect(scopeChannels({ list: 'chile', group: 'gone' }, lista, [])).toEqual([]);
  });

  it('reads what was saved, including the older Lista activa strings', () => {
    expect(readZapScope({ list: 'chile', group: 'news' })).toEqual({ list: 'chile', group: 'news' });
    expect(readZapScope({ list: 'favorites' })).toEqual({ list: 'favorites' });
    expect(readZapScope('favorites')).toEqual({ list: 'favorites' });
    expect(readZapScope('chile')).toEqual(ALL_CHANNELS);
    expect(readZapScope(undefined)).toEqual(ALL_CHANNELS);
    expect(readZapScope({ list: 'chile', group: 7 })).toEqual(ALL_CHANNELS);
  });
});
