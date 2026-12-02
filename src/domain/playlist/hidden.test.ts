import { describe, expect, it } from 'vitest';
import type { Channel } from './channel';
import { hiddenChannels, hiddenKey, hideChannel, readHidden, unhideChannel, visibleChannels } from './hidden';

const channel = (number: number, key: string): Channel => ({ key, number, name: key.toUpperCase(), logo: null, group: null, country: 'CL', sources: [`https://example.com/${number}.m3u8`] });
const lista = [channel(1, 'a'), channel(2, 'b'), channel(3, 'c'), channel(4, 'd')];

describe('Canales ocultos', () => {
  it('hides a Channel and gives it back', () => {
    const hidden = hideChannel([], 'b');

    expect(hidden).toEqual(['b']);
    expect(unhideChannel(hidden, 'b')).toEqual([]);
  });

  it('hiding twice, or giving back one that is not hidden, changes nothing', () => {
    const hidden = hideChannel(['b'], 'b');

    expect(hidden).toEqual(['b']);
    expect(unhideChannel(hidden, 'z')).toBe(hidden);
  });

  it('is kept apart for each Lista', () => {
    expect(hiddenKey('https://a.example/x.m3u')).not.toBe(hiddenKey('https://b.example/x.m3u'));
    expect(hiddenKey('chile')).toBe('hidden:chile');
  });

  it('takes the hidden Channels out of the Lista but keeps the Número de canal of the rest (gaps)', () => {
    const visible = visibleChannels(lista, ['b', 'c']);

    expect(visible.map((c) => c.number)).toEqual([1, 4]);
  });

  it('leaves the Lista as it is when nothing is hidden', () => {
    expect(visibleChannels(lista, [])).toBe(lista);
  });

  it('lists the hidden Channels, in the Lista order, to give them back', () => {
    expect(hiddenChannels(lista, ['d', 'b']).map((c) => c.key)).toEqual(['b', 'd']);
  });

  it('ignores a hidden Channel that left the Lista, and shows it again if it comes back', () => {
    const smaller = lista.filter((c) => c.key !== 'b');

    expect(hiddenChannels(smaller, ['b'])).toEqual([]);
    expect(visibleChannels(smaller, ['b'])).toEqual(smaller);
    expect(visibleChannels(lista, ['b']).map((c) => c.key)).toEqual(['a', 'c', 'd']);
  });

  it('reads what was saved, tolerating anything malformed', () => {
    expect(readHidden(['a', 'b', 'a', 3, null])).toEqual(['a', 'b']);
    expect(readHidden(undefined)).toEqual([]);
    expect(readHidden({ a: 1 })).toEqual([]);
  });
});
