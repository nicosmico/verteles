import type { Channel } from '../../domain/playlist/channel';
import { importPlaylistInChunks } from '../../domain/playlist/importPlaylist';
import { InvalidPlaylistError, PlaylistTooLargeError } from '../../domain/playlist/limits';
import type { FetchTextOptions, Storage } from '../../platform/types';
import type { DownloadFailure } from './downloadNewPlaylist';
import { downloadPlaylistText } from './loadPlaylist';
import { yieldThread } from './yieldThread';

export type RefreshResult =
  /** The Lista came back identical: nothing was touched. */
  | { status: 'same' }
  /** The Lista changed: its copy was replaced and these are its Channels. */
  | { status: 'updated'; channels: Channel[] }
  /** Nothing changed: the copy the viewer had is still there. */
  | { status: 'failed'; reason: DownloadFailure };

/**
 * Actualizar: downloads a saved Lista again. The saved copy is replaced only by a download that is a
 * good Lista with Channels; any failure leaves it as it was, so a bad moment never costs the viewer a Lista.
 */
export async function refreshPlaylist(options: {
  playlist: { url: string; country?: string };
  storage: Storage | null;
  fetchText(url: string, options?: FetchTextOptions): Promise<string>;
  signal?: AbortSignal;
}): Promise<RefreshResult> {
  const { playlist, storage, signal } = options;
  const key = `playlist:${playlist.url}`;
  try {
    const text = await downloadPlaylistText({ url: playlist.url, fetchText: options.fetchText, signal });
    const saved = await storage?.get<{ text: string }>(key).catch(() => undefined);
    if (saved?.text === text) return { status: 'same' };
    // Text with no #EXTINF entry at all is not a Lista (an HTML error page, say).
    if (!text.includes('#EXTINF')) return { status: 'failed', reason: 'not-m3u' };
    const channels = await importPlaylistInChunks(text, { country: playlist.country, yieldThread, signal });
    if (signal?.aborted) return { status: 'failed', reason: 'cancelled' };
    if (channels.length === 0) return { status: 'failed', reason: 'not-m3u' };
    await storage?.set(key, { text, savedAt: Date.now() }).catch(() => {});
    return { status: 'updated', channels };
  } catch (error) {
    if (signal?.aborted) return { status: 'failed', reason: 'cancelled' };
    if (error instanceof InvalidPlaylistError) return { status: 'failed', reason: 'not-m3u' };
    if (error instanceof PlaylistTooLargeError) return { status: 'failed', reason: 'too-large' };
    return { status: 'failed', reason: 'download' };
  }
}
