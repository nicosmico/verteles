import type { Channel } from '../playlist/channel';

/**
 * Favoritos are kept as Identidades de canal, in the order they were marked,
 * so they survive re-downloading the Lista (ADR-0009).
 */
export function toggleFavorite(keys: readonly string[], key: string): string[] {
  return keys.includes(key) ? keys.filter((k) => k !== key) : [...keys, key];
}

/**
 * The Favoritos as a Lista: each marked Channel found in the Lista, in marking
 * order and numbered from 1. One no longer in the Lista is skipped but kept,
 * since the next download may bring it back.
 */
export function resolveFavorites(keys: readonly string[], channels: readonly Channel[]): Channel[] {
  const byKey = new Map(channels.map((channel) => [channel.key, channel]));
  const favorites: Channel[] = [];
  for (const key of keys) {
    const channel = byKey.get(key);
    if (channel) favorites.push({ ...channel, number: favorites.length + 1 });
  }
  return favorites;
}
