import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { generatePlaylist } from '../../../scripts/large-playlist.mjs';
import { importPlaylist, importPlaylistInChunks } from './importPlaylist';

const alplox = readFileSync(new URL('./fixtures/alplox-2026-11-26.m3u', import.meta.url), 'utf8');
const immediately = () => Promise.resolve();

describe('importPlaylistInChunks', () => {
  it('returns the same Channels as importPlaylist for the real Alplox Lista, with and without País', async () => {
    expect(await importPlaylistInChunks(alplox, { country: 'CL', yieldThread: immediately })).toEqual(
      importPlaylist(alplox, { country: 'CL' }),
    );
    expect(await importPlaylistInChunks(alplox, { yieldThread: immediately })).toEqual(importPlaylist(alplox));
  });

  it('returns the same Channels as importPlaylist for a large generated Lista', async () => {
    const large = generatePlaylist(10_000);

    const chunked = await importPlaylistInChunks(large, { yieldThread: immediately });

    expect(chunked).toEqual(importPlaylist(large));
    expect(chunked.length).toBeGreaterThan(5_000);
    expect(chunked.some((channel) => channel.sources.length > 1)).toBe(true);
  });

  it('does not filter by País unless asked: Listas without the [CC] tag keep all their Channels', async () => {
    const text = [
      '#EXTM3U',
      '#EXTINF:-1, Canal Uno',
      'https://one.example/1.m3u8',
      '#EXTINF:-1, Canal Dos',
      'https://one.example/2.m3u8',
    ].join('\n');

    const channels = await importPlaylistInChunks(text, { yieldThread: immediately });

    expect(channels.map((channel) => channel.name)).toEqual(['Canal Uno', 'Canal Dos']);
  });

  it('yields the thread once per chunk of entries, not per entry and not never', async () => {
    let yields = 0;
    const yieldThread = () => {
      yields++;
      return Promise.resolve();
    };

    await importPlaylistInChunks(generatePlaylist(1_000), { chunkSize: 200, yieldThread });

    // 1000 entries in chunks of 200: one yield after each full chunk.
    expect(yields).toBe(5);
  });

  it('lets other tasks run between chunks', async () => {
    const order: string[] = [];
    const yieldThread = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
    setTimeout(() => order.push('other task'), 0);

    await importPlaylistInChunks(generatePlaylist(1_000), { chunkSize: 200, yieldThread }).then(() => order.push('parsed'));

    expect(order).toEqual(['other task', 'parsed']);
  });

  it('stops between chunks when the signal is aborted', async () => {
    const controller = new AbortController();
    const yieldThread = () => {
      controller.abort();
      return Promise.resolve();
    };

    await expect(
      importPlaylistInChunks(generatePlaylist(1_000), { chunkSize: 200, yieldThread, signal: controller.signal }),
    ).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('rejects at once when the signal was already aborted', async () => {
    const controller = new AbortController();
    controller.abort();

    await expect(importPlaylistInChunks(generatePlaylist(10), { signal: controller.signal })).rejects.toMatchObject({ name: 'AbortError' });
  });
});
