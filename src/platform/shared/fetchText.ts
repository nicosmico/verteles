import { PlaylistTooLargeError } from '../../domain/playlist/limits';
import type { FetchTextOptions } from '../types';

export class HttpError extends Error {
  constructor(readonly status: number) {
    super(`HTTP ${status}`);
  }
}

/**
 * Downloads a text resource. With `maxBytes` it refuses an announced size over
 * the cap before reading, and stops reading (cancelling the download) as soon
 * as the body passes it, so a huge Lista never fills a low-end TV's memory.
 */
export async function fetchText(url: string, { signal, maxBytes }: FetchTextOptions = {}): Promise<string> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new HttpError(response.status);
  if (maxBytes === undefined) return response.text();

  const announced = Number(response.headers.get('content-length'));
  if (announced > maxBytes) {
    void response.body?.cancel().catch(() => {});
    throw new PlaylistTooLargeError(maxBytes);
  }
  if (!response.body) return capped(await response.text(), maxBytes);

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let text = '';
  let bytes = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    bytes += value.byteLength;
    if (bytes > maxBytes) {
      void reader.cancel().catch(() => {});
      throw new PlaylistTooLargeError(maxBytes);
    }
    text += decoder.decode(value, { stream: true });
  }
}

function capped(text: string, maxBytes: number): string {
  if (new TextEncoder().encode(text).length > maxBytes) throw new PlaylistTooLargeError(maxBytes);
  return text;
}
