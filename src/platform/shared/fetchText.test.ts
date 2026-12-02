import { afterEach, describe, expect, it, vi } from 'vitest';
import { PlaylistTooLargeError } from '../../domain/playlist/limits';
import { fetchText, HttpError } from './fetchText';

afterEach(() => vi.unstubAllGlobals());

const stubFetch = (response: Response) => vi.stubGlobal('fetch', vi.fn(async () => response));

describe('fetchText', () => {
  it('returns the body of a successful response', async () => {
    stubFetch(new Response('#EXTM3U'));

    expect(await fetchText('https://lists.example/a.m3u')).toBe('#EXTM3U');
  });

  it('rejects with HttpError on a non-2xx response', async () => {
    stubFetch(new Response('nope', { status: 404 }));

    await expect(fetchText('https://lists.example/a.m3u')).rejects.toBeInstanceOf(HttpError);
  });

  it('passes the abort signal to fetch', async () => {
    const fetchMock = vi.fn(async () => new Response('ok'));
    vi.stubGlobal('fetch', fetchMock);
    const controller = new AbortController();

    await fetchText('https://lists.example/a.m3u', { signal: controller.signal });

    expect(fetchMock).toHaveBeenCalledWith('https://lists.example/a.m3u', { signal: controller.signal });
  });

  it('reads a body under the cap, decoding multi-byte text split across chunks', async () => {
    const bytes = new TextEncoder().encode('Televisión Ñuble');
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(bytes.slice(0, 9)); // cuts "ó" in half
        controller.enqueue(bytes.slice(9));
        controller.close();
      },
    });
    stubFetch(new Response(body));

    expect(await fetchText('https://lists.example/a.m3u', { maxBytes: 1_000 })).toBe('Televisión Ñuble');
  });

  it('refuses at once a Lista whose announced size is over the cap', async () => {
    stubFetch(new Response('x'.repeat(50), { headers: { 'content-length': '50' } }));

    await expect(fetchText('https://lists.example/a.m3u', { maxBytes: 10 })).rejects.toBeInstanceOf(PlaylistTooLargeError);
  });

  it('stops reading a body that passes the cap even when it announced no size', async () => {
    let pulled = 0;
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulled++;
        controller.enqueue(new Uint8Array(100));
        if (pulled > 1_000) controller.close();
      },
    });
    stubFetch(new Response(body));

    await expect(fetchText('https://lists.example/a.m3u', { maxBytes: 250 })).rejects.toBeInstanceOf(PlaylistTooLargeError);
    expect(pulled).toBeLessThan(20);
  });

  it('measures bytes, not characters, when the response has no readable body', async () => {
    const response = new Response('ñ'.repeat(10));
    Object.defineProperty(response, 'body', { value: null });
    stubFetch(response);

    await expect(fetchText('https://lists.example/a.m3u', { maxBytes: 15 })).rejects.toBeInstanceOf(PlaylistTooLargeError);
  });
});
