import { describe, expect, it } from 'vitest';
import { activatePlaylist, activePlaylist, addPlaylist, initialLibrary, MAX_PLAYLISTS, readLibrary, setChannelCount } from './library';
import { CHILE } from './suggested';

const url = (n: number) => `https://example.com/${n}.m3u`;

describe('initial library', () => {
  it('is the Lista de Chile, active, when nothing was saved (the app of earlier phases loses nothing)', () => {
    const library = readLibrary({ playlists: undefined, active: undefined });
    expect(library.playlists).toEqual([{ id: CHILE.url, name: 'Chile', url: CHILE.url, country: 'CL' }]);
    expect(activePlaylist(library).id).toBe(CHILE.url);
    expect(library).toEqual(initialLibrary());
  });
});

describe('reading a saved library', () => {
  const saved = [
    { id: CHILE.url, name: 'Chile', url: CHILE.url, country: 'CL', channels: 106 },
    { id: url(1), name: 'Deportes', url: url(1), channels: 42 },
  ];

  it('keeps the Listas and the active one', () => {
    const library = readLibrary({ playlists: saved, active: url(1) });
    expect(library.playlists).toHaveLength(2);
    expect(activePlaylist(library).name).toBe('Deportes');
  });

  it('falls back to the first Lista when the active one is not saved', () => {
    expect(readLibrary({ playlists: saved, active: 'https://gone' }).activeId).toBe(CHILE.url);
    expect(readLibrary({ playlists: saved, active: 5 }).activeId).toBe(CHILE.url);
  });

  it('drops malformed and repeated entries, and falls back to Chile when none is left', () => {
    const library = readLibrary({ playlists: [null, { id: 1 }, saved[1], saved[1]], active: url(1) });
    expect(library.playlists.map((p) => p.id)).toEqual([url(1)]);
    expect(readLibrary({ playlists: [null, 'x'], active: undefined })).toEqual(initialLibrary());
    expect(readLibrary({ playlists: 'broken', active: undefined })).toEqual(initialLibrary());
  });

  it('never reads more than the maximum', () => {
    const many = Array.from({ length: 14 }, (_, i) => ({ id: url(i), name: `L${i}`, url: url(i) }));
    expect(readLibrary({ playlists: many, active: url(0) }).playlists).toHaveLength(MAX_PLAYLISTS);
  });
});

describe('adding a Lista', () => {
  it('appends it and makes it the active one', () => {
    const result = addPlaylist(initialLibrary(), { url: url(1), name: 'Deportes', channels: 42 });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.library.playlists.map((p) => p.name)).toEqual(['Chile', 'Deportes']);
    expect(activePlaylist(result.library)).toEqual({ id: url(1), name: 'Deportes', url: url(1), channels: 42 });
  });

  it('refuses a repeated URL', () => {
    const library = initialLibrary();
    expect(addPlaylist(library, { url: CHILE.url, name: 'Otra', channels: 1 })).toEqual({ ok: false, reason: 'duplicate' });
  });

  it('refuses the eleventh Lista', () => {
    let library = initialLibrary();
    for (let i = 1; i < MAX_PLAYLISTS; i++) {
      const added = addPlaylist(library, { url: url(i), name: `L${i}`, channels: 1 });
      if (!added.ok) throw new Error('should fit');
      library = added.library;
    }
    expect(library.playlists).toHaveLength(MAX_PLAYLISTS);
    expect(addPlaylist(library, { url: url(99), name: 'Sobra', channels: 1 })).toEqual({ ok: false, reason: 'full' });
  });
});

describe('activating a Lista', () => {
  const two = (() => {
    const added = addPlaylist(initialLibrary(), { url: url(1), name: 'Deportes', channels: 42 });
    if (!added.ok) throw new Error('should fit');
    return added.library;
  })();

  it('switches the active Lista', () => {
    expect(activatePlaylist(two, CHILE.url).activeId).toBe(CHILE.url);
  });

  it('ignores a Lista that is not saved', () => {
    expect(activatePlaylist(two, 'https://gone')).toBe(two);
  });

  it('records the channel count of a Lista once it is known', () => {
    expect(setChannelCount(two, CHILE.url, 106).playlists[0]?.channels).toBe(106);
  });
});
