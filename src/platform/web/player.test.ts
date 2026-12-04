// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Handler = (_: unknown, data: Record<string, unknown>) => void;
const instances: FakeHls[] = [];
class FakeHls {
  static Events = { ERROR: 'hlsError' };
  static isSupported = () => true;
  handler: Handler | null = null;
  destroyed = false;
  loaded: string[] = [];
  levels: unknown[] = [];
  currentLevel = 0;
  liveSyncPosition = null;
  constructor() {
    instances.push(this);
  }
  attachMedia() {}
  on(_: string, handler: Handler) {
    this.handler = handler;
  }
  loadSource(url: string) {
    this.loaded.push(url);
  }
  stopLoad() {}
  destroy() {
    this.destroyed = true;
  }
  fail(data: Record<string, unknown>) {
    this.handler?.(null, data);
  }
}
vi.mock('hls.js/light', () => ({ default: FakeHls }));

const BLOCKED = { type: 'networkError', details: 'manifestLoadError', fatal: true, response: { code: 0 } };
const CODEC = { type: 'mediaError', details: 'bufferAppendError', fatal: true };

async function setup(canPlayNative = true) {
  vi.spyOn(HTMLMediaElement.prototype, 'canPlayType').mockReturnValue(canPlayNative ? 'maybe' : '');
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(() => Promise.resolve());
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  vi.stubGlobal('navigator', { userAgent: 'Mozilla/5.0 (X11; Linux) Chrome/120.0', onLine: true });
  const { createWebPlayer } = await import('./player');
  const container = document.createElement('div');
  document.body.appendChild(container);
  const player = createWebPlayer(container);
  const video = container.querySelector('video')!;
  const events: Array<[string, string | undefined]> = [];
  const handler = (event: string, failure?: string) => events.push([event, failure]);
  const load = async (url: string) => {
    player.load(url, handler as never, 'Canal');
    await vi.waitFor(() => expect(instances.some((i) => i.loaded.includes(url))).toBe(true));
  };
  return { player, video, events, load };
}

const lastHls = () => instances[instances.length - 1]!;
const videoError = (video: HTMLVideoElement, code: number) => {
  Object.defineProperty(video, 'error', { value: { code }, configurable: true });
  video.dispatchEvent(new Event('error'));
};

describe('web player orchestration', () => {
  beforeEach(() => {
    instances.length = 0;
    vi.resetModules();
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
  });

  it('retries natively after a CORS-looking failure, without leaking the hls.js instance', async () => {
    const { video, load, events } = await setup();
    await load('https://a.test/1.m3u8');
    const hls = lastHls();
    hls.fail(BLOCKED);
    expect(hls.destroyed).toBe(true);
    expect(video.getAttribute('src')).toBe('https://a.test/1.m3u8');
    expect(events).toEqual([]);
    videoError(video, 2);
    expect(events).toEqual([['error', 'blocked']]);
  });

  it('retries natively after any other fatal error before the first frame, and does not call it blocked', async () => {
    const { video, load, events } = await setup();
    await load('https://a.test/1.m3u8');
    lastHls().fail(CODEC);
    expect(video.getAttribute('src')).toBe('https://a.test/1.m3u8');
    videoError(video, 4);
    expect(events).toEqual([['error', undefined]]);
  });

  it('does not mark blocked when native fails to decode after a CORS-looking failure', async () => {
    const { video, load, events } = await setup();
    await load('https://a.test/1.m3u8');
    lastHls().fail(BLOCKED);
    videoError(video, 3);
    expect(events).toEqual([['error', undefined]]);
  });

  it('reports the failure when the browser cannot play HLS itself', async () => {
    const { video, load, events } = await setup(false);
    await load('https://a.test/1.m3u8');
    lastHls().fail(BLOCKED);
    expect(video.getAttribute('src')).toBeNull();
    expect(events).toEqual([['error', 'blocked']]);
  });

  it('does not fall back once the video has played', async () => {
    const { video, load, events } = await setup();
    await load('https://a.test/1.m3u8');
    video.dispatchEvent(new Event('playing'));
    lastHls().fail(CODEC);
    expect(video.getAttribute('src')).toBeNull();
    expect(events).toEqual([['playing', undefined], ['error', undefined]]);
  });

  it('remembers a blocked host and goes straight to native on later loads', async () => {
    const { video, load, player, events } = await setup();
    await load('https://a.test/1.m3u8');
    lastHls().fail(BLOCKED);
    const created = instances.length;
    player.load('https://a.test/2.m3u8', ((e: string, f?: string) => events.push([e, f])) as never, 'Otro');
    expect(video.getAttribute('src')).toBe('https://a.test/2.m3u8');
    expect(instances.length).toBe(created);
    videoError(video, 2);
    expect(events.at(-1)).toEqual(['error', 'blocked']);
  });

  it('does not remember hosts that failed some other way', async () => {
    const { load } = await setup();
    await load('https://a.test/1.m3u8');
    lastHls().fail(CODEC);
    await load('https://a.test/2.m3u8');
    expect(lastHls().loaded).toEqual(['https://a.test/2.m3u8']);
  });

  it('resets the per-load flags: a normal load after a native one reports plain errors', async () => {
    const { video, load, events } = await setup();
    await load('https://a.test/1.m3u8');
    lastHls().fail(BLOCKED);
    await load('https://b.test/1.m3u8');
    lastHls().fail(CODEC);
    videoError(video, 2);
    expect(events).toEqual([['error', undefined]]);
  });
});
