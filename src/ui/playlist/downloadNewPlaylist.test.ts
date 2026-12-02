import { describe, expect, it } from 'vitest';
import { PlaylistTooLargeError } from '../../domain/playlist/limits';
import type { Storage } from '../../platform/types';
import { downloadNewPlaylist } from './downloadNewPlaylist';

const URL = 'https://lists.example/deportes.m3u';
const m3u = (...names: string[]) => ['#EXTM3U', ...names.flatMap((n) => [`#EXTINF:-1, ${n}`, `https://s.example/${n}.m3u8`])].join('\n');

function memoryStorage(): Storage & { data: Record<string, unknown> } {
  const data: Record<string, unknown> = {};
  return {
    data,
    get: async <T>(key: string) => data[key] as T | undefined,
    set: async (key, value) => void (data[key] = value),
    remove: async (key) => void delete data[key],
  };
}

describe('downloading a new Lista', () => {
  it('returns its Channels and keeps the copy for the next opening', async () => {
    const storage = memoryStorage();
    const result = await downloadNewPlaylist({ url: URL, storage, fetchText: async () => m3u('A', 'B') });
    expect(result.ok && result.channels.map((c) => c.name)).toEqual(['A', 'B']);
    expect(Object.keys(storage.data)).toEqual([`playlist:${URL}`]);
  });

  it('an unreachable URL is a download failure and saves nothing', async () => {
    const storage = memoryStorage();
    const result = await downloadNewPlaylist({ url: URL, storage, fetchText: async () => Promise.reject(new TypeError('Failed to fetch')) });
    expect(result).toEqual({ ok: false, reason: 'download' });
    expect(storage.data).toEqual({});
  });

  it('a URL the server says does not exist is told apart from one that cannot be reached', async () => {
    const result = await downloadNewPlaylist({ url: URL, storage: null, fetchText: async () => Promise.reject(Object.assign(new Error('HTTP 404'), { status: 404 })) });
    expect(result).toEqual({ ok: false, reason: 'not-found' });
  });

  it('a page that is not an M3U (no entries, or entries without a stream) saves nothing', async () => {
    for (const text of ['<html>404</html>', '#EXTM3U\n#EXTINF:-1, Sin url']) {
      const storage = memoryStorage();
      const result = await downloadNewPlaylist({ url: URL, storage, fetchText: async () => text });
      expect(result).toEqual({ ok: false, reason: 'not-m3u' });
      expect(storage.data).toEqual({});
    }
  });

  it('a Lista over the size cap says so', async () => {
    const result = await downloadNewPlaylist({ url: URL, storage: null, fetchText: async () => Promise.reject(new PlaylistTooLargeError(10)) });
    expect(result).toEqual({ ok: false, reason: 'too-large' });
  });

  it('a cancelled download is reported as cancelled', async () => {
    const controller = new AbortController();
    controller.abort();
    const result = await downloadNewPlaylist({ url: URL, storage: null, fetchText: async () => m3u('A'), signal: controller.signal });
    expect(result).toEqual({ ok: false, reason: 'cancelled' });
  });

  it('cancelled after the download finished, it deletes the copy it saved', async () => {
    const storage = memoryStorage();
    const controller = new AbortController();
    const result = await downloadNewPlaylist({
      url: URL,
      storage,
      signal: controller.signal,
      fetchText: async () => {
        queueMicrotask(() => controller.abort());
        return m3u('A');
      },
    });
    expect(result).toEqual({ ok: false, reason: 'cancelled' });
    expect(storage.data).toEqual({});
  });

  it('never reuses a stale saved copy: a new Lista always downloads', async () => {
    const storage = memoryStorage();
    storage.data[`playlist:${URL}`] = { text: m3u('Viejo'), savedAt: 1 };
    let downloads = 0;
    const result = await downloadNewPlaylist({
      url: URL,
      storage,
      fetchText: async () => (downloads++, m3u('Nuevo')),
    });
    expect(downloads).toBe(1);
    expect(result.ok && result.channels.map((c) => c.name)).toEqual(['Nuevo']);
  });
});
