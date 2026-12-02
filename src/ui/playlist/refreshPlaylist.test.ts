import { describe, expect, it } from 'vitest';
import { PlaylistTooLargeError } from '../../domain/playlist/limits';
import type { Storage } from '../../platform/types';
import { refreshPlaylist } from './refreshPlaylist';

const URL = 'https://lists.example/deportes.m3u';
const KEY = `playlist:${URL}`;
const m3u = (...names: string[]) => ['#EXTM3U', ...names.flatMap((n) => [`#EXTINF:-1, ${n}`, `https://s.example/${n}.m3u8`])].join('\n');
const saved = (text: string) => ({ text, savedAt: 1 });

function memoryStorage(initial: Record<string, unknown> = {}): Storage & { data: Record<string, unknown> } {
  const data: Record<string, unknown> = { ...initial };
  return {
    data,
    get: async <T>(key: string) => data[key] as T | undefined,
    set: async (key, value) => void (data[key] = value),
    remove: async (key) => void delete data[key],
  };
}

describe('refreshing a Lista (Actualizar)', () => {
  it('says it is up to date, and touches nothing, when the download is the saved text', async () => {
    const text = m3u('A', 'B');
    const storage = memoryStorage({ [KEY]: saved(text) });
    const result = await refreshPlaylist({ playlist: { url: URL }, storage, fetchText: async () => text });
    expect(result).toEqual({ status: 'same' });
    expect(storage.data[KEY]).toEqual(saved(text));
  });

  it('replaces the saved copy and returns the new Channels when the Lista changed', async () => {
    const storage = memoryStorage({ [KEY]: saved(m3u('A')) });
    const result = await refreshPlaylist({ playlist: { url: URL }, storage, fetchText: async () => m3u('A', 'B', 'C') });
    expect(result.status === 'updated' && result.channels.map((c) => c.name)).toEqual(['A', 'B', 'C']);
    expect((storage.data[KEY] as { text: string }).text).toBe(m3u('A', 'B', 'C'));
  });

  it('keeps the old copy when the download fails, and says why', async () => {
    const storage = memoryStorage({ [KEY]: saved(m3u('A')) });
    const result = await refreshPlaylist({ playlist: { url: URL }, storage, fetchText: async () => Promise.reject(new TypeError('Failed to fetch')) });
    expect(result).toEqual({ status: 'failed', reason: 'download' });
    expect(storage.data[KEY]).toEqual(saved(m3u('A')));
  });

  it('keeps the old copy when what comes back is not a Lista, or has no Channels', async () => {
    for (const text of ['<html>404</html>', '#EXTM3U\n#EXTINF:-1, Sin url']) {
      const storage = memoryStorage({ [KEY]: saved(m3u('A')) });
      const result = await refreshPlaylist({ playlist: { url: URL }, storage, fetchText: async () => text });
      expect(result).toEqual({ status: 'failed', reason: 'not-m3u' });
      expect(storage.data[KEY]).toEqual(saved(m3u('A')));
    }
  });

  it('a Lista over the size cap keeps the old copy', async () => {
    const storage = memoryStorage({ [KEY]: saved(m3u('A')) });
    const result = await refreshPlaylist({ playlist: { url: URL }, storage, fetchText: async () => Promise.reject(new PlaylistTooLargeError(10)) });
    expect(result).toEqual({ status: 'failed', reason: 'too-large' });
    expect(storage.data[KEY]).toEqual(saved(m3u('A')));
  });

  it('cancelled (the Lista was deleted meanwhile) saves nothing', async () => {
    const controller = new AbortController();
    const storage = memoryStorage();
    const result = await refreshPlaylist({
      playlist: { url: URL },
      storage,
      fetchText: async () => {
        controller.abort();
        return m3u('A');
      },
      signal: controller.signal,
    });
    expect(result).toEqual({ status: 'failed', reason: 'cancelled' });
    expect(storage.data).toEqual({});
  });

  it('keeps only the País of a Lista that filters by it, like loading it does', async () => {
    const text = ['#EXTM3U', '#EXTINF:-1, Uno [CL]', 'https://s.example/1.m3u8', '#EXTINF:-1, Dos [AR]', 'https://s.example/2.m3u8'].join('\n');
    const result = await refreshPlaylist({ playlist: { url: URL, country: 'CL' }, storage: memoryStorage(), fetchText: async () => text });
    expect(result.status === 'updated' && result.channels.map((c) => c.name)).toEqual(['Uno']);
  });

  it('without storage it still returns the Channels, since there is no copy to compare with', async () => {
    const result = await refreshPlaylist({ playlist: { url: URL }, storage: null, fetchText: async () => m3u('A') });
    expect(result.status).toBe('updated');
  });
});
