import type { Channel } from './channel';

/** Storage key of the Canales ocultos of a Lista: each Lista keeps its own. */
export const hiddenKey = (listId: string) => `hidden:${listId}`;

/** Reads what was saved under `hidden:<id>`: Identidades de canal, tolerating anything malformed. */
export function readHidden(stored: unknown): string[] {
  if (!Array.isArray(stored)) return [];
  return [...new Set((stored as unknown[]).filter((key): key is string => typeof key === 'string'))];
}

/** Hides a Channel (by its Identidad de canal). */
export function hideChannel(hidden: readonly string[], key: string): string[] {
  return hidden.includes(key) ? [...hidden] : [...hidden, key];
}

/** Gives a hidden Channel back; one that is not hidden changes nothing. */
export function unhideChannel(hidden: string[], key: string): string[] {
  return hidden.includes(key) ? hidden.filter((other) => other !== key) : hidden;
}

/** The Channels the viewer sees: the Lista without its Canales ocultos. Números de canal stay as they were (gaps). */
export function visibleChannels(channels: Channel[], hidden: readonly string[]): Channel[] {
  if (hidden.length === 0) return channels;
  const gone = new Set(hidden);
  return channels.filter((channel) => !gone.has(channel.key));
}

/** The Canales ocultos that are in the Lista, in its order: what Ajustes lists to give back. */
export function hiddenChannels(channels: Channel[], hidden: readonly string[]): Channel[] {
  if (hidden.length === 0) return [];
  const gone = new Set(hidden);
  return channels.filter((channel) => gone.has(channel.key));
}
