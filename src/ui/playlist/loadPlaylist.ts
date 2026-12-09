import type { Channel } from '../../domain/playlist/channel';
import { importPlaylistInChunks } from '../../domain/playlist/importPlaylist';
import { isIptvOrgUrl } from '../../domain/playlist/iptvOrg';
import { InvalidPlaylistError, MAX_PLAYLIST_BYTES, PlaylistTooLargeError } from '../../domain/playlist/limits';
import type { FetchTextOptions, Storage } from '../../platform/types';
import { yieldThread as yieldToBrowser } from './yieldThread';

/** A Lista that takes longer than this to download is given up on, so a hung connection never waits forever. */
export const DOWNLOAD_TIMEOUT_MS = 30_000;

export interface LoadedPlaylist {
  channels: Channel[];
  /** Where the Channels came from: the copy saved on this device, or a fresh download. */
  source: 'saved' | 'network';
  /** How long parsing these Channels took (ms), downloads excluded. */
  parseMs: number;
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
  /**
   * The Lista to load: its URL and, for Listas whose names carry the [CC] tag, the País to keep. `previousUrl` is
   * where a Lista that moved kept its copy (see `previousUrl` in the library): used while the new url has none.
   */
  playlist: { url: string; country?: string; previousUrl?: string };
  /** Web only: the Sources marked `verteles-cors` go first (see `corsFirst` in the importer). */
  corsFirst?: boolean;
  /** Web served over https only: the `http:` Sources go last (see `httpLast` in the importer). */
  httpLast?: boolean;
  /** Null when the platform cannot persist. */
  storage: Storage | null;
  fetchText(url: string, options?: FetchTextOptions): Promise<string>;
  /** Cancels the download (and the parsing at its next chunk). */
  signal?: AbortSignal;
  /** The largest Lista accepted, in bytes. Defaults to {@link MAX_PLAYLIST_BYTES}. */
  maxBytes?: number;
  /** The download is cancelled after this long (ms). Defaults to {@link DOWNLOAD_TIMEOUT_MS}. */
  timeoutMs?: number;
  /** Injected for tests: how parsing gives the thread back, and the clock that times it. */
  yieldThread?: () => Promise<void>;
  now?: () => number;
  /** Called with the duration (ms) of every parse, the background refresh's included. */
  onParsed?: (ms: number) => void;
}

/**
 * Loads a Lista, saved-copy first: with a copy on the device the Channels are
 * available at once and the download only refreshes it; without one, the
 * download is awaited (and rejects when there is no network). Parsing is done
 * in chunks, so a Lista of thousands of Channels does not freeze the TV.
 */
export async function loadPlaylist(options: Options): Promise<LoadedPlaylist> {
  const { playlist, storage, signal, maxBytes = MAX_PLAYLIST_BYTES, now = () => performance.now(), onParsed } = options;
  const key = `playlist:${playlist.url}`;
  const download = () => downloadPlaylistText({ url: playlist.url, fetchText: options.fetchText, signal, maxBytes, timeoutMs: options.timeoutMs });
  const parse = (text: string, persist: boolean) =>
    parseAndSave(text, { playlist, storage, signal, persist, corsFirst: options.corsFirst, httpLast: options.httpLast, yieldThread: options.yieldThread, now, onParsed });
  const oldKey = playlist.previousUrl === undefined ? null : `playlist:${playlist.previousUrl}`;
  // Once the copy of the new url is saved (or was already), the old one has nothing left to do.
  const dropOld = () => (oldKey === null ? undefined : storage?.remove(oldKey).catch(() => {}));

  const current = await storage?.get<SavedPlaylist>(key).catch(() => undefined);
  // A Lista that moved and was never downloaded from its new url shows what it had, from the old one.
  const saved = current ?? (oldKey === null ? undefined : await storage?.get<SavedPlaylist>(oldKey).catch(() => undefined));
  if (saved) {
    // Any failure (offline, too large, cancelled, not parseable) keeps the saved copy.
    const refreshed = download()
      .then(async (text) => {
        if (current && text === current.text) {
          await dropOld();
          return null;
        }
        const { channels } = await parse(text, true);
        await dropOld();
        return channels;
      })
      .catch(() => null);
    const { channels, parseMs } = await parse(saved.text, false);
    return { channels, source: 'saved', parseMs, refreshed };
  }

  const text = await download();
  const { channels, parseMs } = await parse(text, true);
  return { channels, source: 'network', parseMs, refreshed: Promise.resolve(null) };
}

/**
 * Parses a Lista's text in chunks and, with `persist`, saves it as the copy on this device. Nothing is saved
 * once `signal` is aborted (a deleted Lista must leave no copy behind). Rejects with InvalidPlaylistError for
 * text that is not a Lista (or, with `rejectEmpty`, one with no Channels) and with AbortError when cancelled.
 */
export async function parseAndSave(
  text: string,
  options: {
    playlist: { url: string; country?: string };
    storage: Storage | null;
    signal?: AbortSignal;
    persist: boolean;
    corsFirst?: boolean;
    httpLast?: boolean;
    rejectEmpty?: boolean;
    yieldThread?: () => Promise<void>;
    now?: () => number;
    onParsed?: (ms: number) => void;
  },
): Promise<{ channels: Channel[]; parseMs: number }> {
  const { playlist, storage, signal, now = () => performance.now() } = options;
  // Text with no #EXTINF entry at all is not a Lista (an HTML error page, say): never show it as empty.
  if (!text.includes('#EXTINF')) throw new InvalidPlaylistError();
  const startedAt = now();
  const channels = await importPlaylistInChunks(text, { country: playlist.country, iptvOrg: isIptvOrgUrl(playlist.url), corsFirst: options.corsFirst, httpLast: options.httpLast, yieldThread: options.yieldThread ?? yieldToBrowser, signal });
  const parseMs = now() - startedAt;
  options.onParsed?.(parseMs);
  throwIfAborted(signal);
  if (options.rejectEmpty && channels.length === 0) throw new InvalidPlaylistError();
  if (options.persist) await storage?.set(`playlist:${playlist.url}`, { text, savedAt: Date.now() } satisfies SavedPlaylist).catch(() => {});
  return { channels, parseMs };
}

/**
 * Downloads a Lista's text: cancellable, capped in size and given up on after a timeout, so a hung
 * connection never waits forever. Rejects when cancelled (AbortError), too large or unreachable.
 */
export async function downloadPlaylistText(options: {
  url: string;
  fetchText(url: string, options?: FetchTextOptions): Promise<string>;
  signal?: AbortSignal;
  maxBytes?: number;
  timeoutMs?: number;
}): Promise<string> {
  const { url, signal, maxBytes = MAX_PLAYLIST_BYTES } = options;
  throwIfAborted(signal);
  const controller = new AbortController();
  const cancel = () => controller.abort();
  signal?.addEventListener('abort', cancel);
  const timer = setTimeout(cancel, options.timeoutMs ?? DOWNLOAD_TIMEOUT_MS);
  let text: string;
  try {
    text = await options.fetchText(url, { signal: controller.signal, maxBytes });
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', cancel);
  }
  throwIfAborted(signal);
  if (text.length > maxBytes) throw new PlaylistTooLargeError(maxBytes);
  return text;
}

function throwIfAborted(signal: AbortSignal | undefined): void {
  if (!signal?.aborted) return;
  const error = new Error('Download cancelled');
  error.name = 'AbortError';
  throw error;
}
