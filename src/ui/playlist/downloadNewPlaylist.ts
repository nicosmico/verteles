import type { Channel } from '../../domain/playlist/channel';
import { InvalidPlaylistError, PlaylistTooLargeError } from '../../domain/playlist/limits';
import type { FetchTextOptions, Storage } from '../../platform/types';
import { loadPlaylist } from './loadPlaylist';

export type DownloadFailure = 'download' | 'not-m3u' | 'too-large' | 'cancelled';
export type DownloadResult = { ok: true; channels: Channel[] } | { ok: false; reason: DownloadFailure };

/**
 * Downloads a Lista the viewer is adding, with at least one Channel. Its copy
 * stays saved on the device only when it is a good Lista: a failure leaves
 * nothing behind.
 */
export async function downloadNewPlaylist(options: {
  url: string;
  storage: Storage | null;
  fetchText(url: string, options?: FetchTextOptions): Promise<string>;
  signal?: AbortSignal;
}): Promise<DownloadResult> {
  const { url, storage, signal } = options;
  const key = `playlist:${url}`;
  try {
    // A new Lista always comes from the network: a stale copy left by an earlier try is never reused.
    await storage?.remove(key).catch(() => {});
    const loaded = await loadPlaylist({ playlist: { url }, storage, fetchText: options.fetchText, signal });
    // Cancelled once the download had finished: the copy it saved belongs to no Lista.
    if (signal?.aborted) {
      await storage?.remove(key).catch(() => {});
      return { ok: false, reason: 'cancelled' };
    }
    if (loaded.channels.length > 0) return { ok: true, channels: loaded.channels };
    // Entries without a stream: not a Lista. loadPlaylist already saved the text.
    await storage?.remove(key).catch(() => {});
    return { ok: false, reason: 'not-m3u' };
  } catch (error) {
    if (signal?.aborted) {
      await storage?.remove(key).catch(() => {});
      return { ok: false, reason: 'cancelled' };
    }
    if (error instanceof InvalidPlaylistError) return { ok: false, reason: 'not-m3u' };
    if (error instanceof PlaylistTooLargeError) return { ok: false, reason: 'too-large' };
    return { ok: false, reason: 'download' };
  }
}
