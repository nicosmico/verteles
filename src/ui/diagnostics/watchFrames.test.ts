import { describe, expect, it } from 'vitest';
import { watchFrames } from './watchFrames';

/** A frame source the test drives by hand. */
function fakeFrames() {
  let callback: ((now: number) => void) | null = null;
  return {
    request: (next: (now: number) => void) => {
      callback = next;
      return 1;
    },
    cancel: () => {
      callback = null;
    },
    frame: (now: number) => callback?.(now),
  };
}

describe('watchFrames', () => {
  it('reports the longest gap between frames', () => {
    const frames = fakeFrames();
    const watcher = watchFrames(frames.request, frames.cancel);

    for (const now of [0, 16, 32, 180, 196]) frames.frame(now);

    expect(watcher.stop()).toBe(148);
  });

  it('reports null when fewer than two frames were seen', () => {
    const frames = fakeFrames();
    const watcher = watchFrames(frames.request, frames.cancel);

    frames.frame(0);

    expect(watcher.stop()).toBeNull();
  });

  it('ignores frames after stop', () => {
    const frames = fakeFrames();
    const watcher = watchFrames(frames.request, frames.cancel);
    frames.frame(0);
    frames.frame(16);

    watcher.stop();
    frames.frame(500);

    expect(watcher.stop()).toBe(16);
  });
});
