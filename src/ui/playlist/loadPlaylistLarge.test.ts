import { describe, expect, it } from 'vitest';
import { generatePlaylist } from '../../../scripts/large-playlist.mjs';
import { PlaylistTooLargeError } from '../../domain/playlist/limits';
import type { Storage } from '../../platform/types';
import { loadPlaylist } from './loadPlaylist';

const URL_ = 'https://lists.example/world.m3u';

function memoryStorage(): Storage & { data: Record<string, unknown> } {
  const data: Record<string, unknown> = {};
  return {
    data,
    get: async <T>(key: string) => data[key] as T | undefined,
    set: async (key, value) => void (data[key] = value),
    remove: async (key) => void delete data[key],
  };
}

describe('loadPlaylist (large Listas, other sources)', () => {
  it('keeps every Channel of a Lista that has no País, and parses in chunks that yield the thread', async () => {
    let yields = 0;
    const text = generatePlaylist(1_000);

    const loaded = await loadPlaylist({
      playlist: { url: URL_ },
      storage: null,
      fetchText: async () => text,
      yieldThread: () => {
        yields++;
        return Promise.resolve();
      },
    });

    expect(loaded.channels.length).toBeGreaterThan(700);
    expect(yields).toBeGreaterThanOrEqual(5);
  });

  it('still filters by País when the Lista asks for it', async () => {
    const text = generatePlaylist(1_000);

    const loaded = await loadPlaylist({ playlist: { url: URL_, country: 'CL' }, storage: null, fetchText: async () => text });

    expect(loaded.channels.length).toBeGreaterThan(0);
    expect(loaded.channels.every((channel) => channel.country === 'CL')).toBe(true);
  });

  it('reports how long parsing took, using the injected clock', async () => {
    const clock = [100, 160];
    const parsed: number[] = [];

    const loaded = await loadPlaylist({
      playlist: { url: URL_ },
      storage: null,
      fetchText: async () => generatePlaylist(10),
      now: () => clock.shift() ?? 0,
      onParsed: (ms) => parsed.push(ms),
    });

    expect(loaded.parseMs).toBe(60);
    expect(parsed).toEqual([60]);
  });

  it('rejects a Lista over the size cap, and saves nothing', async () => {
    const storage = memoryStorage();

    await expect(
      loadPlaylist({ playlist: { url: URL_ }, storage, maxBytes: 100, fetchText: async () => generatePlaylist(50) }),
    ).rejects.toBeInstanceOf(PlaylistTooLargeError);
    expect(storage.data).toEqual({});
  });

  it('asks the download to enforce the cap, so it stops early instead of reading everything', async () => {
    let asked: { maxBytes?: number } = {};

    await loadPlaylist({
      playlist: { url: URL_ },
      storage: null,
      maxBytes: 5_000,
      fetchText: async (_url, options) => {
        asked = options ?? {};
        return generatePlaylist(5);
      },
    });

    expect(asked.maxBytes).toBe(5_000);
  });

  it('cancels the download: rejects with an AbortError and saves nothing', async () => {
    const storage = memoryStorage();
    const controller = new AbortController();
    const hangs = (_url: string, options?: { signal?: AbortSignal }) =>
      new Promise<string>((_resolve, reject) => {
        options?.signal?.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })));
      });

    const loading = loadPlaylist({ playlist: { url: URL_ }, storage, signal: controller.signal, fetchText: hangs });
    controller.abort();

    await expect(loading).rejects.toMatchObject({ name: 'AbortError' });
    expect(storage.data).toEqual({});
  });

  it('does not save or parse a Lista whose download finished after the cancel', async () => {
    const storage = memoryStorage();
    const controller = new AbortController();

    const loading = loadPlaylist({
      playlist: { url: URL_ },
      storage,
      signal: controller.signal,
      fetchText: async () => {
        controller.abort();
        return generatePlaylist(10);
      },
    });

    await expect(loading).rejects.toMatchObject({ name: 'AbortError' });
    expect(storage.data).toEqual({});
  });
});
