import { describe, expect, it, vi } from 'vitest';
import { watchForStrayPause } from './liveResume';

function setup(options: { tuned?: boolean; playRejects?: boolean } = {}) {
  const listeners = new Map<string, Set<() => void>>();
  const target = (owner: Record<string, unknown>) => ({
    addEventListener: (type: string, fn: () => void) => {
      const key = `${owner.name}:${type}`;
      listeners.set(key, (listeners.get(key) ?? new Set()).add(fn));
    },
    removeEventListener: (type: string, fn: () => void) => listeners.get(`${owner.name}:${type}`)?.delete(fn),
  });
  const video = { name: 'video', paused: true, ...target({ name: 'video' }) };
  const document = { name: 'doc', visibilityState: 'visible', ...target({ name: 'doc' }) };
  const calls: string[] = [];
  let tuned = options.tuned ?? true;
  const stop = watchForStrayPause({
    video,
    document,
    isTuned: () => tuned,
    goLive: () => calls.push('live'),
    play: () => {
      calls.push('play');
      return options.playRejects ? Promise.reject(new DOMException('no', 'NotAllowedError')) : Promise.resolve();
    },
  });
  const fire = (owner: string, type: string) => listeners.get(`${owner}:${type}`)?.forEach((fn) => fn());
  return { video, document, calls, fire, stop, setTuned: (value: boolean) => (tuned = value) };
}

const flush = () => new Promise((resolve) => setTimeout(resolve));

describe('resuming live playback after a stray pause', () => {
  it('a pause event while visible goes live, then plays', async () => {
    const { calls, fire } = setup();
    fire('video', 'pause');
    await flush();
    expect(calls).toEqual(['live', 'play']);
  });

  it('leaving the native full screen resumes', async () => {
    const { calls, fire } = setup();
    fire('video', 'webkitendfullscreen');
    await flush();
    expect(calls).toEqual(['live', 'play']);
  });

  it('a pause while hidden waits for the page to come back', async () => {
    const { calls, fire, document } = setup();
    document.visibilityState = 'hidden';
    fire('video', 'pause');
    fire('doc', 'visibilitychange');
    await flush();
    expect(calls).toEqual([]);

    document.visibilityState = 'visible';
    fire('doc', 'visibilitychange');
    await flush();
    expect(calls).toEqual(['live', 'play']);
  });

  it('does nothing when the video is already playing', async () => {
    const { calls, fire, video } = setup();
    video.paused = false;
    fire('doc', 'visibilitychange');
    fire('video', 'webkitendfullscreen');
    await flush();
    expect(calls).toEqual([]);
  });

  it('does nothing when no Channel is tuned (the app stopped it)', async () => {
    const { calls, fire, setTuned } = setup();
    setTuned(false);
    fire('video', 'pause');
    await flush();
    expect(calls).toEqual([]);
  });

  it('swallows a refused play()', async () => {
    const unhandled = vi.fn();
    process.on('unhandledRejection', unhandled);
    const { fire } = setup({ playRejects: true });
    fire('video', 'pause');
    await flush();
    process.off('unhandledRejection', unhandled);
    expect(unhandled).not.toHaveBeenCalled();
  });

  it('stops listening once disposed', async () => {
    const { calls, fire, stop } = setup();
    stop();
    fire('video', 'pause');
    await flush();
    expect(calls).toEqual([]);
  });
});
