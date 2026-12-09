import { describe, expect, it } from 'vitest';
import type { Storage } from '../../platform/types';
import { loadPlaylist } from './loadPlaylist';
import { refreshPlaylist } from './refreshPlaylist';

// A Lista that moved (Chile: Alplox → chile.m3u) keeps its old copy under the old url until the new one is saved.
const OLD = 'https://old.example/channels.m3u';
const NEW = 'https://new.example/chile.m3u';
const OLD_KEY = `playlist:${OLD}`;
const NEW_KEY = `playlist:${NEW}`;
const moved = { url: NEW, country: 'CL', previousUrl: OLD };
const m3u = (...names: string[]) => ['#EXTM3U', ...names.flatMap((n) => [`#EXTINF:-1, ${n} [CL]`, `https://s.example/${n}.m3u8`])].join('\n');
const saved = (text: string) => ({ text, savedAt: 1 });
const offline = () => Promise.reject(new Error('offline'));

function memoryStorage(initial: Record<string, unknown> = {}): Storage & { data: Record<string, unknown> } {
  const data: Record<string, unknown> = { ...initial };
  return {
    data,
    get: async <T>(key: string) => data[key] as T | undefined,
    set: async (key, value) => void (data[key] = value),
    remove: async (key) => void delete data[key],
  };
}

describe('loading a Lista that moved', () => {
  it('uses the old copy at once, without waiting for the network, when there is no copy of the new url', async () => {
    const storage = memoryStorage({ [OLD_KEY]: saved(m3u('Viejo')) });
    const loaded = await loadPlaylist({ playlist: moved, storage, fetchText: () => new Promise<string>(() => {}) });
    expect(loaded.source).toBe('saved');
    expect(loaded.channels.map((c) => c.name)).toEqual(['Viejo']);
  });

  it('keeps using the old copy while the new one cannot be downloaded', async () => {
    const storage = memoryStorage({ [OLD_KEY]: saved(m3u('Viejo')) });
    const loaded = await loadPlaylist({ playlist: moved, storage, fetchText: offline });
    expect(await loaded.refreshed).toBeNull();
    expect(storage.data[OLD_KEY]).toEqual(saved(m3u('Viejo')));
    expect(storage.data[NEW_KEY]).toBeUndefined();
    const again = await loadPlaylist({ playlist: moved, storage, fetchText: offline });
    expect(again.channels.map((c) => c.name)).toEqual(['Viejo']);
  });

  it('saves the new file once it arrives, hands over its Channels and then deletes the old copy', async () => {
    const storage = memoryStorage({ [OLD_KEY]: saved(m3u('Viejo')) });
    const loaded = await loadPlaylist({ playlist: moved, storage, fetchText: async () => m3u('Nuevo', 'Otro') });
    expect((await loaded.refreshed)?.map((c) => c.name)).toEqual(['Nuevo', 'Otro']);
    expect((storage.data[NEW_KEY] as { text: string }).text).toBe(m3u('Nuevo', 'Otro'));
    expect(storage.data[OLD_KEY]).toBeUndefined();
  });

  it('keeps the old copy when the new file is not a Lista', async () => {
    const storage = memoryStorage({ [OLD_KEY]: saved(m3u('Viejo')) });
    const loaded = await loadPlaylist({ playlist: moved, storage, fetchText: async () => '<html>404</html>' });
    expect(await loaded.refreshed).toBeNull();
    expect(storage.data[OLD_KEY]).toEqual(saved(m3u('Viejo')));
    expect(storage.data[NEW_KEY]).toBeUndefined();
  });

  it('ignores the old copy when the new url has its own, and removes the leftover once refreshed', async () => {
    const storage = memoryStorage({ [OLD_KEY]: saved(m3u('Viejo')), [NEW_KEY]: saved(m3u('Nuevo')) });
    const loaded = await loadPlaylist({ playlist: moved, storage, fetchText: async () => m3u('Nuevo') });
    expect(loaded.channels.map((c) => c.name)).toEqual(['Nuevo']);
    expect(await loaded.refreshed).toBeNull();
    expect(storage.data[OLD_KEY]).toBeUndefined();
  });

  it('a fresh install with no copy at all fails offline, so the app can offer Reintentar', async () => {
    await expect(loadPlaylist({ playlist: moved, storage: memoryStorage(), fetchText: offline })).rejects.toThrow('offline');
  });

  it('puts the Sources a browser can read first only when asked (the web)', async () => {
    const text = [
      '#EXTM3U',
      '#EXTINF:-1 tvg-id="uno",Uno [CL]\nhttps://s/a.m3u8',
      '#EXTINF:-1 tvg-id="uno" verteles-cors="1",Uno [CL]\nhttps://s/b.m3u8',
    ].join('\n');
    const web = await loadPlaylist({ playlist: moved, storage: memoryStorage(), fetchText: async () => text, corsFirst: true });
    expect(web.channels[0]?.sources).toEqual(['https://s/b.m3u8', 'https://s/a.m3u8']);
    const tv = await loadPlaylist({ playlist: moved, storage: memoryStorage(), fetchText: async () => text });
    expect(tv.channels[0]?.sources).toEqual(['https://s/a.m3u8', 'https://s/b.m3u8']);
  });
});

describe('Actualizar on a Lista that moved', () => {
  it('downloads the new file, saves it under the new url and deletes the old copy', async () => {
    const storage = memoryStorage({ [OLD_KEY]: saved(m3u('Viejo')) });
    const result = await refreshPlaylist({ playlist: moved, storage, fetchText: async () => m3u('Nuevo') });
    expect(result.status === 'updated' && result.channels.map((c) => c.name)).toEqual(['Nuevo']);
    expect((storage.data[NEW_KEY] as { text: string }).text).toBe(m3u('Nuevo'));
    expect(storage.data[OLD_KEY]).toBeUndefined();
  });

  it('keeps the old copy when it fails', async () => {
    const storage = memoryStorage({ [OLD_KEY]: saved(m3u('Viejo')) });
    expect(await refreshPlaylist({ playlist: moved, storage, fetchText: offline })).toEqual({ status: 'failed', reason: 'download' });
    expect(storage.data[OLD_KEY]).toEqual(saved(m3u('Viejo')));
  });
});
