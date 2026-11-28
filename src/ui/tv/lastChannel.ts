import type { Channel } from '../../domain/playlist/channel';

/** Storage key of the last Channel watched. */
export const LAST_CHANNEL = 'lastChannel';

export interface LastChannel {
  /** Identidad de canal: finds it again in the Lista. */
  key: string;
  /** The whole Channel, to tune it before the Lista loads; null when saved by an older version. */
  channel: Channel | null;
}

/**
 * Reads the saved last Channel. It is saved whole (the Channel, Fuentes
 * included), so it can be tuned before the Lista loads. Older versions saved only its Identidad de
 * canal (a string); anything damaged is treated as absent, or as just a key
 * when the key survives.
 */
export function readLastChannel(stored: unknown): LastChannel | null {
  if (typeof stored === 'string') return stored ? { key: stored, channel: null } : null;
  if (typeof stored !== 'object' || stored === null) return null;
  const saved = stored as Partial<Channel>;
  if (typeof saved.key !== 'string' || !saved.key) return null;
  return { key: saved.key, channel: isChannel(saved) ? saved : null };
}

function isChannel(saved: Partial<Channel>): saved is Channel {
  return (
    typeof saved.number === 'number' &&
    typeof saved.name === 'string' &&
    Array.isArray(saved.sources) &&
    saved.sources.length > 0 &&
    saved.sources.every((source) => typeof source === 'string')
  );
}
