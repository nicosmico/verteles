import type { Channel } from '../../domain/playlist/channel';
import { InvalidPlaylistError, PlaylistTooLargeError } from '../../domain/playlist/limits';
import type { FetchTextOptions, Storage } from '../../platform/types';
import type { DownloadFailure } from './downloadNewPlaylist';
import { downloadPlaylistText, parseAndSave } from './loadPlaylist';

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
  playlist: { url: string; country?: string; previousUrl?: string };
  /** Web only: the Sources marked `verteles-cors` go first. */
  corsFirst?: boolean;
  /** Web served over https only: the `http:` Sources go last. */
  httpLast?: boolean;
  storage: Storage | null;
  fetchText(url: string, options?: FetchTextOptions): Promise<string>;
  signal?: AbortSignal;
}): Promise<RefreshResult> {
  const { playlist, storage, signal } = options;
  const key = `playlist:${playlist.url}`;
  try {
    const text = await downloadPlaylistText({ url: playlist.url, fetchText: options.fetchText, signal });
    const saved = await storage?.get<{ text: string }>(key).catch(() => undefined);
    // A Lista that moved leaves its old copy behind: it goes once the new one is saved (or already was).
    const dropOld = () => (playlist.previousUrl === undefined ? undefined : storage?.remove(`playlist:${playlist.previousUrl}`).catch(() => {}));
    if (saved?.text === text) {
      await dropOld();
      return { status: 'same' };
    }
    const { channels } = await parseAndSave(text, { playlist, storage, signal, persist: true, corsFirst: options.corsFirst, httpLast: options.httpLast, rejectEmpty: true });
    await dropOld();
    return { status: 'updated', channels };
  } catch (error) {
    if (signal?.aborted) return { status: 'failed', reason: 'cancelled' };
    if (error instanceof InvalidPlaylistError) return { status: 'failed', reason: 'not-m3u' };
    if (error instanceof PlaylistTooLargeError) return { status: 'failed', reason: 'too-large' };
    return { status: 'failed', reason: 'download' };
  }
}
