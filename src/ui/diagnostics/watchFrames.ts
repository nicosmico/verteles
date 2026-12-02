import { createFrameMeter } from '../list/frameMeter';

type RequestFrame = (callback: (now: number) => void) => number;

/**
 * Times every frame from now until `stop()`, to find the worst one while a
 * Lista loads (a frame over 100 ms is a visible freeze on the TV). The frame
 * source is injected for tests; it defaults to `requestAnimationFrame`.
 */
export function watchFrames(
  requestFrame: RequestFrame = (callback) => requestAnimationFrame(callback),
  cancelFrame: (id: number) => void = (id) => cancelAnimationFrame(id),
) {
  const meter = createFrameMeter({ windowMs: Number.POSITIVE_INFINITY });
  let pending = 0;
  let running = true;
  const tick = (now: number) => {
    if (!running) return;
    meter.tick(now);
    pending = requestFrame(tick);
  };
  pending = requestFrame(tick);
  return {
    /** Stops watching and returns the longest frame in ms, or null when fewer than two frames were seen. */
    stop(): number | null {
      running = false;
      cancelFrame(pending);
      const stats = meter.stats();
      return stats ? Math.round(stats.worstFrameMs) : null;
    },
  };
}
