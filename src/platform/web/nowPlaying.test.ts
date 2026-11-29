import { afterEach, expect, it, vi } from 'vitest';
import { setNowPlaying } from './nowPlaying';

afterEach(() => vi.unstubAllGlobals());

it('sets the Channel name as title, Verteles as artist and the square artwork', () => {
  class FakeMetadata {
    constructor(public init: unknown) {}
  }
  const session = { metadata: null as unknown };
  vi.stubGlobal('MediaMetadata', FakeMetadata);
  vi.stubGlobal('navigator', { mediaSession: session });
  vi.stubGlobal('document', { baseURI: 'https://example.com/verteles/' });
  setNowPlaying('TVN');
  const init = (session.metadata as FakeMetadata).init as { title: string; artist: string; artwork: { sizes: string; type: string }[] };
  expect(init.title).toBe('TVN');
  expect(init.artist).toBe('Verteles');
  expect(init.artwork.map((a) => [a.sizes, a.type])).toEqual([['192x192', 'image/png'], ['512x512', 'image/png']]);
});

it('does nothing when the browser has no Media Session', () => {
  vi.stubGlobal('navigator', {});
  expect(() => setNowPlaying('TVN')).not.toThrow();
});
