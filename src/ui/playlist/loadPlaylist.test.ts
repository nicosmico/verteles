import { describe, expect, it } from 'vitest';
import { InvalidPlaylistError, PlaylistTooLargeError } from '../../domain/playlist/limits';
import type { SuggestedPlaylist } from '../../domain/playlist/suggested';
import type { FetchTextOptions, Storage } from '../../platform/types';
import { loadPlaylist } from './loadPlaylist';

const CHILE: SuggestedPlaylist = { name: 'Chile', url: 'https://lists.example/chile.m3u', country: 'CL' };
const m3u = (...names: string[]) =>
  ['#EXTM3U', ...names.flatMap((name) => [`#EXTINF:-1, ${name} [CL]`, `https://streams.example/${name}.m3u8`])].join('\n');

function memoryStorage(initial: Record<string, unknown> = {}): Storage & { data: Record<string, unknown> } {
  const data = { ...initial };
  return {
    data,
    get: async <T>(key: string) => data[key] as T | undefined,
    set: async (key, value) => void (data[key] = value),
    remove: async (key) => void delete data[key],
  };
}

describe('loadPlaylist', () => {
  it('without a saved copy, downloads the Lista, saves it and returns its Channels', async () => {
    const storage = memoryStorage();

    const loaded = await loadPlaylist({ playlist: CHILE, storage, fetchText: async () => m3u('TVN', 'Mega') });

    expect(loaded.channels.map((channel) => channel.name)).toEqual(['TVN', 'Mega']);
    expect(loaded.source).toBe('network');
    expect(Object.values(storage.data)).toEqual([expect.objectContaining({ text: m3u('TVN', 'Mega') })]);
  });

  it('with a saved copy, returns its Channels at once without waiting for the network', async () => {
    const storage = memoryStorage({ 'playlist:https://lists.example/chile.m3u': { text: m3u('TVN'), savedAt: 1 } });
    const neverAnswers = () => new Promise<string>(() => {});

    const loaded = await loadPlaylist({ playlist: CHILE, storage, fetchText: neverAnswers });

    expect(loaded.source).toBe('saved');
    expect(loaded.channels.map((channel) => channel.name)).toEqual(['TVN']);
  });

  it('refreshes a saved copy in the background and reports the new Channels only when the Lista changed', async () => {
    const key = 'playlist:https://lists.example/chile.m3u';
    const storage = memoryStorage({ [key]: { text: m3u('TVN'), savedAt: 1 } });

    const changed = await loadPlaylist({ playlist: CHILE, storage, fetchText: async () => m3u('TVN', 'Mega') });
    expect((await changed.refreshed)?.map((channel) => channel.name)).toEqual(['TVN', 'Mega']);
    expect(storage.data[key]).toEqual(expect.objectContaining({ text: m3u('TVN', 'Mega') }));

    const unchanged = await loadPlaylist({ playlist: CHILE, storage, fetchText: async () => m3u('TVN', 'Mega') });
    expect(await unchanged.refreshed).toBeNull();
  });

  it('keeps the saved copy when the background refresh fails', async () => {
    const key = 'playlist:https://lists.example/chile.m3u';
    const storage = memoryStorage({ [key]: { text: m3u('TVN'), savedAt: 1 } });

    const loaded = await loadPlaylist({ playlist: CHILE, storage, fetchText: () => Promise.reject(new Error('offline')) });

    expect(await loaded.refreshed).toBeNull();
    expect(storage.data[key]).toEqual(expect.objectContaining({ text: m3u('TVN') }));
  });

  it('without a saved copy and without network, fails so the app can offer to retry', async () => {
    const offline = () => Promise.reject(new Error('offline'));

    await expect(loadPlaylist({ playlist: CHILE, storage: memoryStorage(), fetchText: offline })).rejects.toThrow('offline');
    await expect(loadPlaylist({ playlist: CHILE, storage: null, fetchText: offline })).rejects.toThrow('offline');
  });

  it('rejects a download that is not a Lista, instead of showing it as empty', async () => {
    const html = async () => '<html>Service unavailable</html>';

    await expect(loadPlaylist({ playlist: CHILE, storage: memoryStorage(), fetchText: html })).rejects.toBeInstanceOf(InvalidPlaylistError);
  });

  it('rejects with PlaylistTooLargeError when the download is over the cap', async () => {
    const big = async () => m3u('TVN');

    await expect(loadPlaylist({ playlist: CHILE, storage: null, fetchText: big, maxBytes: 10 })).rejects.toBeInstanceOf(PlaylistTooLargeError);
  });

  it('cancels a download that takes longer than the timeout', async () => {
    const hung = (_url: string, options?: FetchTextOptions) =>
      new Promise<string>((_resolve, reject) =>
        options?.signal?.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' }))),
      );

    await expect(loadPlaylist({ playlist: CHILE, storage: null, fetchText: hung, timeoutMs: 20 })).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('never saves a refresh that was cancelled while it was in flight (a deleted Lista leaves no copy behind)', async () => {
    const key = 'playlist:https://lists.example/chile.m3u';
    const storage = memoryStorage({ [key]: { text: m3u('TVN'), savedAt: 1 } });
    const controller = new AbortController();
    let answer!: (text: string) => void;
    const fetchText = () => new Promise<string>((resolve) => (answer = resolve));

    const loaded = await loadPlaylist({ playlist: CHILE, storage, fetchText, signal: controller.signal });
    controller.abort();
    await storage.remove(key);
    answer(m3u('TVN', 'Mega'));

    expect(await loaded.refreshed).toBeNull();
    expect(storage.data[key]).toBeUndefined();
  });

  it('tidies a Lista of iptv-org, and only those', async () => {
    const text = '#EXTM3U\n#EXTINF:-1 tvg-id="13C.cl@SD" group-title="News",13C (1080p) [Geo-blocked]\nhttps://s/13c.m3u8';

    const catalog = await loadPlaylist({ playlist: { url: 'https://iptv-org.github.io/iptv/countries/cl.m3u' }, storage: null, fetchText: async () => text });
    const other = await loadPlaylist({ playlist: { url: 'https://lists.example/cl.m3u' }, storage: null, fetchText: async () => text });

    expect(catalog.channels[0]).toMatchObject({ name: '13C', group: 'Noticias' });
    expect(other.channels[0]).toMatchObject({ name: '13C (1080p) [Geo-blocked]', group: 'News' });
  });
});
