import { describe, expect, it } from 'vitest';
import { activatePlaylist, activePlaylist, addPlaylist, initialLibrary, MAX_PLAYLISTS, previousUrl, readLibrary, removePlaylist, setChannelCount, type Library } from './library';
import { CHILE, LEGACY_CHILE_URL } from './suggested';

const url = (n: number) => `https://example.com/${n}.m3u`;

describe('initial library', () => {
  it('is the Lista de Chile, active, when nothing was saved (the app of earlier phases loses nothing)', () => {
    const library = readLibrary({ playlists: undefined, active: undefined });
    expect(library.playlists).toEqual([{ id: CHILE.url, name: 'Verteles Chile', url: CHILE.url, country: 'CL' }]);
    expect(activePlaylist(library).id).toBe(CHILE.url);
    expect(library).toEqual(initialLibrary());
  });
});

describe('reading a saved library', () => {
  const saved = [
    { id: CHILE.url, name: 'Verteles Chile', url: CHILE.url, country: 'CL', channels: 106 },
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

/** The Lista de Chile as `v0.4.x` saved it: the Alplox URL is its id and its url. */
const v04Chile = { id: LEGACY_CHILE_URL, name: 'Chile', url: LEGACY_CHILE_URL, country: 'CL', channels: 106 };

describe('migrating the Lista de Chile of v0.4.x', () => {
  it('keeps its id, so Favoritos, Canales ocultos and the Lista activa still point to it, and takes the new url and name', () => {
    const library = readLibrary({ playlists: [v04Chile], active: LEGACY_CHILE_URL });
    expect(library.playlists).toEqual([{ id: LEGACY_CHILE_URL, name: 'Verteles Chile', url: CHILE.url, country: 'CL', channels: 106 }]);
    expect(library.activeId).toBe(LEGACY_CHILE_URL);
    expect(activePlaylist(library).url).toBe(CHILE.url);
  });

  it('keeps the place of the Lista among the others and the rest untouched', () => {
    const deportes = { id: url(1), name: 'Deportes', url: url(1), channels: 42 };
    const library = readLibrary({ playlists: [deportes, v04Chile], active: url(1) });
    expect(library.playlists.map((p) => [p.id, p.name, p.url])).toEqual([
      [url(1), 'Deportes', url(1)],
      [LEGACY_CHILE_URL, 'Verteles Chile', CHILE.url],
    ]);
    expect(library.activeId).toBe(url(1));
  });

  it('respects a name the viewer chose', () => {
    const library = readLibrary({ playlists: [{ ...v04Chile, name: 'Mi tele' }], active: LEGACY_CHILE_URL });
    expect(library.playlists[0]).toMatchObject({ id: LEGACY_CHILE_URL, name: 'Mi tele', url: CHILE.url });
  });

  it('is done once: reading what it already saved changes nothing', () => {
    const once = readLibrary({ playlists: [v04Chile], active: LEGACY_CHILE_URL });
    expect(readLibrary({ playlists: once.playlists, active: once.activeId })).toEqual(once);
  });

  it('does not bring Chile back for whoever deleted it', () => {
    const deportes = { id: url(1), name: 'Deportes', url: url(1) };
    const library = readLibrary({ playlists: [deportes], active: url(1) });
    expect(library.playlists.map((p) => p.id)).toEqual([url(1)]);
  });

  it('leaves alone an Alplox Lista the viewer added by hand (it has no País filter)', () => {
    const mine = { id: LEGACY_CHILE_URL, name: 'Alplox', url: LEGACY_CHILE_URL };
    expect(readLibrary({ playlists: [mine], active: LEGACY_CHILE_URL }).playlists).toEqual([mine]);
  });

  it('leaves it as it was when another Lista already uses the new url, so two Listas never share a copy', () => {
    const already = { id: CHILE.url, name: 'Verteles Chile', url: CHILE.url, country: 'CL' };
    const library = readLibrary({ playlists: [v04Chile, already], active: CHILE.url });
    expect(library.playlists.map((p) => [p.id, p.url])).toEqual([
      [LEGACY_CHILE_URL, LEGACY_CHILE_URL],
      [CHILE.url, CHILE.url],
    ]);
  });

  it('keeps the limit of Listas', () => {
    const many = Array.from({ length: 12 }, (_, i) => ({ id: url(i), name: `L${i}`, url: url(i) }));
    const library = readLibrary({ playlists: [v04Chile, ...many], active: LEGACY_CHILE_URL });
    expect(library.playlists).toHaveLength(MAX_PLAYLISTS);
    expect(library.playlists[0]?.url).toBe(CHILE.url);
  });

  it('names where a Lista that moved kept its copy: under its old url, which is its id', () => {
    const [moved] = readLibrary({ playlists: [v04Chile], active: LEGACY_CHILE_URL }).playlists;
    expect(previousUrl(moved!)).toBe(LEGACY_CHILE_URL);
    expect(previousUrl(initialLibrary().playlists[0]!)).toBeUndefined();
  });
});

describe('a new install', () => {
  it('starts with Verteles Chile at its url, with no other Lista', () => {
    const library = readLibrary({ playlists: undefined, active: undefined });
    expect(library.playlists).toEqual([{ id: CHILE.url, name: 'Verteles Chile', url: CHILE.url, country: 'CL' }]);
    expect(CHILE.url).toBe('https://nicosmico.github.io/verteles/chile/chile.m3u');
  });
});

describe('adding a Lista', () => {
  it('appends it and makes it the active one', () => {
    const result = addPlaylist(initialLibrary(), { url: url(1), name: 'Deportes', channels: 42 });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.library.playlists.map((p) => p.name)).toEqual(['Verteles Chile', 'Deportes']);
    expect(activePlaylist(result.library)).toEqual({ id: url(1), name: 'Deportes', url: url(1), channels: 42 });
  });

  it('refuses a repeated URL', () => {
    const library = initialLibrary();
    expect(addPlaylist(library, { url: CHILE.url, name: 'Otra', channels: 1 })).toEqual({ ok: false, reason: 'duplicate' });
  });

  it('refuses the URL of a Lista that moved: its id is the old one, its url the new one', () => {
    const library = readLibrary({ playlists: [v04Chile], active: LEGACY_CHILE_URL });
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

describe('removing a Lista', () => {
  /** Chile, Deportes and Mia, with the given one active. */
  const three = (activeId: string): Library => ({
    playlists: [...initialLibrary().playlists, { id: url(1), name: 'Deportes', url: url(1) }, { id: url(2), name: 'Mia', url: url(2) }],
    activeId,
  });

  it('removes one that is not the active one and keeps the active one', () => {
    const result = removePlaylist(three(url(2)), url(1));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.library.playlists.map((p) => p.name)).toEqual(['Verteles Chile', 'Mia']);
    expect(result.library.activeId).toBe(url(2));
    expect(result.wasActive).toBe(false);
  });

  it('removing the active one makes the first of the others active', () => {
    const result = removePlaylist(three(url(2)), url(2));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.library.activeId).toBe(CHILE.url);
    expect(result.wasActive).toBe(true);
  });

  it('Verteles Chile can go too: the first of the others takes over', () => {
    const result = removePlaylist(three(CHILE.url), CHILE.url);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.library.playlists.map((p) => p.name)).toEqual(['Deportes', 'Mia']);
    expect(result.library.activeId).toBe(url(1));
  });

  it('never removes the last Lista, whichever it is', () => {
    expect(removePlaylist(initialLibrary(), CHILE.url)).toEqual({ ok: false, reason: 'last' });
  });

  it('a Lista that is not saved changes nothing', () => {
    expect(removePlaylist(three(CHILE.url), 'https://gone')).toEqual({ ok: false, reason: 'unknown' });
  });

  it('a removed Lista can be added again', () => {
    const result = removePlaylist(three(CHILE.url), url(1));
    if (!result.ok) throw new Error('setup');
    expect(addPlaylist(result.library, { url: url(1), name: 'Deportes', channels: 2 }).ok).toBe(true);
  });
});
