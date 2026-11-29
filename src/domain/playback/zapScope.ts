import { resolveFavorites } from '../favorites/favorites';
import type { Channel } from '../playlist/channel';

/**
 * Alcance del Zapping: what CH± and Anterior/Siguiente walk. The Lista
 * importada, whole (`group: null`, Todos) or one of its Grupos, or the
 * Favoritos. It follows where the viewer picked the Channel.
 */
export type ZapScope = { list: 'chile'; group: string | null } | { list: 'favorites' };

export const ALL_CHANNELS: ZapScope = { list: 'chile', group: null };

/**
 * The Channels to walk. A Grupo keeps its Channels' Números de canal (the
 * Lista's); the Favoritos are numbered by their place among them.
 */
export function scopeChannels(scope: ZapScope, channels: readonly Channel[], favoriteKeys: readonly string[]): Channel[] {
  if (scope.list === 'favorites') return resolveFavorites(favoriteKeys, channels);
  if (scope.group === null) return [...channels];
  return channels.filter((channel) => channel.group === scope.group);
}

/** Reads a saved scope; older versions saved only the Lista activa as 'chile' or 'favorites'. */
export function readZapScope(stored: unknown): ZapScope {
  if (stored === 'favorites') return { list: 'favorites' };
  if (typeof stored !== 'object' || stored === null) return ALL_CHANNELS;
  const saved = stored as { list?: unknown; group?: unknown };
  if (saved.list === 'favorites') return { list: 'favorites' };
  if (saved.list === 'chile' && (saved.group === null || typeof saved.group === 'string')) return { list: 'chile', group: saved.group };
  return ALL_CHANNELS;
}
