import { describe, expect, it } from 'vitest';
import { behindLive, watchLiveEdge, type LiveEdgeVideo } from './liveEdge';

function fakeClock() {
  let now = 0;
  let timers: Array<{ at: number; run: () => void }> = [];
  return {
    setTimer(run: () => void, ms: number) {
      const timer = { at: now + ms, run };
      timers.push(timer);
      return () => {
        timers = timers.filter((t) => t !== timer);
      };
    },
    advance(ms: number) {
      const end = now + ms;
      for (;;) {
        const next = timers.filter((t) => t.at <= end).sort((a, b) => a.at - b.at)[0];
        if (!next) break;
        now = next.at;
        timers = timers.filter((t) => t !== next);
        next.run();
      }
      now = end;
    },
  };
}

const video = (currentTime: number, seekableEnd: number | null): LiveEdgeVideo => ({
  currentTime,
  seekable: { length: seekableEnd === null ? 0 : 1, end: () => seekableEnd ?? 0 },
});

describe('behindLive', () => {
  it('measures against hls.js live sync position when it has one', () => {
    expect(behindLive(video(100, 200), 140)).toBe(40);
  });

  it('measures against the end of what can be sought otherwise (native HLS)', () => {
    expect(behindLive(video(100, 160), null)).toBe(60);
  });

  it('is zero when nothing is known, and never negative', () => {
    expect(behindLive(video(0, null), null)).toBe(0);
    expect(behindLive(video(120, 100), null)).toBe(0);
  });
});

describe('watchLiveEdge', () => {
  const setup = (behind: { value: number }, active = true) => {
    const clock = fakeClock();
    const jumps: number[] = [];
    const stop = watchLiveEdge({
      clock,
      intervalMs: 5000,
      maxBehindSec: 10,
      behindSec: () => behind.value,
      isActive: () => active,
      goLive: () => {
        jumps.push(behind.value);
        behind.value = 0;
      },
    });
    return { clock, jumps, stop };
  };

  it('jumps to live once the video is more than 10 s behind, at the next check', () => {
    const behind = { value: 11 };
    const { clock, jumps } = setup(behind);
    clock.advance(4999);
    expect(jumps).toEqual([]);
    clock.advance(1);
    expect(jumps).toEqual([11]);
  });

  it('leaves a video within 10 s alone', () => {
    const { clock, jumps } = setup({ value: 10 });
    clock.advance(60_000);
    expect(jumps).toEqual([]);
  });

  it('keeps checking: a later drift jumps again', () => {
    const behind = { value: 0 };
    const { clock, jumps } = setup(behind);
    clock.advance(10_000);
    behind.value = 45;
    clock.advance(5000);
    expect(jumps).toEqual([45]);
  });

  it('does nothing while no Channel is tuned, and stops when told to', () => {
    const idle = setup({ value: 99 }, false);
    idle.clock.advance(20_000);
    expect(idle.jumps).toEqual([]);

    const live = setup({ value: 99 });
    live.stop();
    live.clock.advance(20_000);
    expect(live.jumps).toEqual([]);
  });
});
