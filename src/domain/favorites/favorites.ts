import type { Channel } from '../playlist/channel';

/**
 * What a Favorito keeps of its Channel: enough to play and show it without loading its Lista
 * (never the Lista itself, so the size per Favorito stays small).
 */
export interface FavoriteCopy {
  name: string;
  logo: string | null;
  group: string | null;
  sources: string[];
}

/**
 * A Favorito: the Channel of a Lista the viewer marked. Its key is (Lista, Identidad de canal), so the
 * same Channel in two Listas makes two Favoritos (ADR-0009). `copy` is null for one migrated from
 * phase 2, which saved only keys: it is completed when its Channel shows up in the Lista.
 */
export interface Favorite {
  /** The Lista's id. */
  listId: string;
  /** Identidad de canal. */
  key: string;
  copy: FavoriteCopy | null;
}

/** A Favorito as a Channel to show and play: numbered by its place among the Favoritos, and naming its Lista. */
export type FavoriteChannel = Channel & { listId: string; listName: string };

/** Which Channel is on screen, across Listas: a Channel of the Lista activa has no `listId` of its own. */
export function channelRef(listId: string, key: string): string {
  return `${listId}\n${key}`;
}

const same = (favorite: Favorite, listId: string, key: string) => favorite.listId === listId && favorite.key === key;

export function isFavorite(favorites: readonly Favorite[], listId: string, key: string): boolean {
  return favorites.some((favorite) => same(favorite, listId, key));
}

const copyOf = (channel: Channel): FavoriteCopy => ({
  name: channel.name,
  logo: channel.logo,
  group: channel.group,
  sources: [...channel.sources],
});

/** Marks a Channel of a Lista at the end, in the order it was marked, or unmarks it. */
export function toggleFavorite(favorites: readonly Favorite[], listId: string, channel: Channel): Favorite[] {
  if (isFavorite(favorites, listId, channel.key)) return favorites.filter((favorite) => !same(favorite, listId, channel.key));
  return [...favorites, { listId, key: channel.key, copy: copyOf(channel) }];
}

/**
 * The Favoritos as a Lista: in marking order and numbered from 1, each with its Lista's name. One without
 * a copy is skipped (not deleted): it is shown once its Channel is seen.
 */
export function resolveFavorites(favorites: readonly Favorite[], listName: (listId: string) => string): FavoriteChannel[] {
  const resolved: FavoriteChannel[] = [];
  for (const { listId, key, copy } of favorites) {
    if (!copy) continue;
    resolved.push({
      key,
      number: resolved.length + 1,
      name: copy.name,
      logo: copy.logo,
      group: copy.group,
      country: null,
      sources: copy.sources,
      listId,
      listName: listName(listId),
    });
  }
  return resolved;
}

/**
 * Refreshes the copies of the Favoritos of `listId` that appear in `channels` (the Lista was loaded or
 * downloaded again). The same array comes back when nothing changed. A Channel the Lista no longer brings
 * keeps its copy: the next download may bring it back.
 */
export function updateCopies(favorites: readonly Favorite[], listId: string, channels: readonly Channel[]): Favorite[] {
  const wanted = new Set(favorites.filter((favorite) => favorite.listId === listId).map((favorite) => favorite.key));
  if (wanted.size === 0) return favorites as Favorite[];
  const found = new Map<string, Channel>();
  for (const channel of channels) if (wanted.has(channel.key)) found.set(channel.key, channel);
  let changed = false;
  const next = favorites.map((favorite) => {
    const channel = favorite.listId === listId ? found.get(favorite.key) : undefined;
    if (!channel || sameCopy(favorite.copy, channel)) return favorite;
    changed = true;
    return { ...favorite, copy: copyOf(channel) };
  });
  return changed ? next : (favorites as Favorite[]);
}

/** Source URLs often carry rotating tokens in the query: they must not rewrite the copy on every load. */
const withoutQuery = (url: string): string => url.split(/[?#]/, 1)[0] ?? url;

function sameCopy(copy: FavoriteCopy | null, channel: Channel): boolean {
  return (
    !!copy &&
    copy.name === channel.name &&
    copy.logo === channel.logo &&
    copy.group === channel.group &&
    copy.sources.length === channel.sources.length &&
    copy.sources.every((source, at) => withoutQuery(source) === withoutQuery(channel.sources[at] ?? ''))
  );
}

/** How many Favoritos a Lista has: what its deletion says it takes with it. */
export function countListFavorites(favorites: readonly Favorite[], listId: string): number {
  return favorites.filter((favorite) => favorite.listId === listId).length;
}

/** Deleting a Lista deletes its Favoritos; says how many there were. */
export function removeListFavorites(favorites: readonly Favorite[], listId: string): { favorites: Favorite[]; removed: number } {
  const removed = countListFavorites(favorites, listId);
  return { favorites: removed === 0 ? (favorites as Favorite[]) : favorites.filter((favorite) => favorite.listId !== listId), removed };
}

/**
 * Reads the saved Favoritos, tolerating anything damaged. Phase 2 saved only Identidades de canal (strings),
 * all of the Lista that existed then (`legacyListId`, Chile): they become Favoritos without copy.
 */
export function readFavorites(stored: unknown, legacyListId: string): Favorite[] {
  if (!Array.isArray(stored)) return [];
  const favorites: Favorite[] = [];
  for (const item of stored as unknown[]) {
    const favorite = readFavorite(item, legacyListId);
    if (favorite && !isFavorite(favorites, favorite.listId, favorite.key)) favorites.push(favorite);
  }
  return favorites;
}

function readFavorite(item: unknown, legacyListId: string): Favorite | null {
  if (typeof item === 'string') return item ? { listId: legacyListId, key: item, copy: null } : null;
  if (typeof item !== 'object' || item === null) return null;
  const { listId, key, copy } = item as Record<string, unknown>;
  if (typeof listId !== 'string' || typeof key !== 'string' || !key) return null;
  return { listId, key, copy: readCopy(copy) };
}

function readCopy(stored: unknown): FavoriteCopy | null {
  if (typeof stored !== 'object' || stored === null) return null;
  const { name, logo, group, sources } = stored as Record<string, unknown>;
  if (typeof name !== 'string' || !Array.isArray(sources) || sources.length === 0) return null;
  if (!sources.every((source) => typeof source === 'string')) return null;
  return {
    name,
    logo: typeof logo === 'string' ? logo : null,
    group: typeof group === 'string' ? group : null,
    sources: sources as string[],
  };
}
