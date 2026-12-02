import { CHILE } from './suggested';

/** Most Listas a viewer can keep. */
export const MAX_PLAYLISTS = 10;

/** A Lista importada the viewer saved. Its `id` is its URL; its text lives apart, in `playlist:<url>`. */
export interface SavedPlaylist {
  id: string;
  name: string;
  url: string;
  /** Keep only Channels of this País (only the Lista de Chile uses it). */
  country?: string;
  /** How many Channels it had the last time it was loaded; shown in Mis Listas without opening it. */
  channels?: number;
}

/** The saved Listas, in the order they were added, and which one is the Lista activa. */
export interface Library {
  playlists: SavedPlaylist[];
  activeId: string;
}

export type AddResult = { ok: true; library: Library } | { ok: false; reason: 'duplicate' | 'full' };

const chile = (): SavedPlaylist => ({ id: CHILE.url, name: CHILE.name, url: CHILE.url, country: CHILE.country });

/** Without a registry the app has only the Lista de Chile, active: whoever had the app loses nothing. */
export function initialLibrary(): Library {
  return { playlists: [chile()], activeId: CHILE.url };
}

/** Reads what was saved under `playlists` and `activePlaylist`, tolerating anything missing or malformed. */
export function readLibrary(stored: { playlists: unknown; active: unknown }): Library {
  const playlists: SavedPlaylist[] = [];
  if (Array.isArray(stored.playlists)) {
    for (const item of stored.playlists as unknown[]) {
      const saved = readEntry(item);
      if (saved && !playlists.some((p) => p.id === saved.id) && playlists.length < MAX_PLAYLISTS) playlists.push(saved);
    }
  }
  const first = playlists[0];
  if (!first) return initialLibrary();
  const activeId = playlists.some((p) => p.id === stored.active) ? (stored.active as string) : first.id;
  return { playlists, activeId };
}

function readEntry(item: unknown): SavedPlaylist | null {
  if (typeof item !== 'object' || item === null) return null;
  const { id, name, url, country, channels } = item as Record<string, unknown>;
  if (typeof id !== 'string' || typeof name !== 'string' || typeof url !== 'string') return null;
  const saved: SavedPlaylist = { id, name, url };
  if (typeof country === 'string') saved.country = country;
  if (typeof channels === 'number') saved.channels = channels;
  return saved;
}

/** The Lista activa. */
export function activePlaylist(library: Library): SavedPlaylist {
  return library.playlists.find((p) => p.id === library.activeId) ?? library.playlists[0] ?? chile();
}

/** Saves a new Lista and makes it the active one. */
export function addPlaylist(library: Library, added: { url: string; name: string; channels: number }): AddResult {
  if (library.playlists.some((p) => p.id === added.url)) return { ok: false, reason: 'duplicate' };
  if (library.playlists.length >= MAX_PLAYLISTS) return { ok: false, reason: 'full' };
  const saved: SavedPlaylist = { id: added.url, name: added.name, url: added.url, channels: added.channels };
  return { ok: true, library: { playlists: [...library.playlists, saved], activeId: saved.id } };
}

/** Makes a saved Lista the active one; one that is not saved changes nothing. */
export function activatePlaylist(library: Library, id: string): Library {
  if (id === library.activeId || !library.playlists.some((p) => p.id === id)) return library;
  return { ...library, activeId: id };
}

export type RemoveResult = { ok: true; library: Library; wasActive: boolean } | { ok: false; reason: 'last' | 'unknown' };

/**
 * Removes a saved Lista; any can go (Chile included) except the last. If it was the Lista activa, the first
 * of the others takes over.
 */
export function removePlaylist(library: Library, id: string): RemoveResult {
  if (!library.playlists.some((p) => p.id === id)) return { ok: false, reason: 'unknown' };
  const playlists = library.playlists.filter((p) => p.id !== id);
  const first = playlists[0];
  if (!first) return { ok: false, reason: 'last' };
  const wasActive = library.activeId === id;
  return { ok: true, library: { playlists, activeId: wasActive ? first.id : library.activeId }, wasActive };
}

/** Remembers how many Channels a Lista has. */
export function setChannelCount(library: Library, id: string, channels: number): Library {
  if (library.playlists.find((p) => p.id === id)?.channels === channels) return library;
  return { ...library, playlists: library.playlists.map((p) => (p.id === id ? { ...p, channels } : p)) };
}
