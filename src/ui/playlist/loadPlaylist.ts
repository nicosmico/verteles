import type { Channel } from '../../domain/playlist/channel';
import { importPlaylist } from '../../domain/playlist/importPlaylist';
import type { SuggestedPlaylist } from '../../domain/playlist/suggested';
import type { Storage } from '../../platform/types';

export interface LoadedPlaylist {
  channels: Channel[];
  /** Where the Channels came from: the copy saved on this device, or a fresh download. */
  source: 'saved' | 'network';
  /**
   * The background refresh of a saved copy: the new Channels when the Lista
   * changed, null when it did not or the download failed.
   */
  refreshed: Promise<Channel[] | null>;
}

interface SavedPlaylist {
  text: string;
  savedAt: number;
}

interface Options {
  playlist: SuggestedPlaylist;
  /** Null when the platform cannot persist. */
  storage: Storage | null;
  fetchText(url: string): Promise<string>;
}

/**
 * Loads a Lista sugerida, saved-copy first: with a copy on the device the
 * Channels are available at once and the download only refreshes it; without
 * one, the download is awaited (and rejects when there is no network).
 */
export async function loadPlaylist({ playlist, storage, fetchText }: Options): Promise<LoadedPlaylist> {
  const key = `playlist:${playlist.url}`;
  const toChannels = (text: string) => importPlaylist(text, { country: playlist.country });
  const save = (text: string) => storage?.set(key, { text, savedAt: Date.now() } satisfies SavedPlaylist).catch(() => {});

  const saved = await storage?.get<SavedPlaylist>(key).catch(() => undefined);
  if (saved) {
    const refreshed = fetchText(playlist.url).then(
      async (text) => {
        if (text === saved.text) return null;
        await save(text);
        return toChannels(text);
      },
      () => null,
    );
    return { channels: toChannels(saved.text), source: 'saved', refreshed };
  }

  const text = await fetchText(playlist.url);
  await save(text);
  return { channels: toChannels(text), source: 'network', refreshed: Promise.resolve(null) };
}
