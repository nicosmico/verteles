/** How far past the player's normal live position the video may fall before the app jumps to live. */
export const MAX_BEHIND_LIVE_SEC = 10;

/**
 * Native HLS (Safari) has no live sync position, only the end of what can be sought, and it normally plays about
 * three target durations behind that end. This assumes target durations of up to ~7 s, so the jump only fires
 * on a real drift.
 */
export const NATIVE_SYNC_DISTANCE_SEC = 20;

/** The slice of a `<video>` this needs. */
export interface LiveEdgeVideo {
  readonly currentTime: number;
  readonly seekable: { readonly length: number; end(index: number): number };
}

/**
 * Seconds the video is behind the live edge. hls.js knows where live is (`liveSyncPosition`, which already
 * leaves its own safety margin); native HLS only has the end of what can be sought.
 */
export function behindLive(video: LiveEdgeVideo, liveSyncPosition: number | null): number {
  const edge =
    liveSyncPosition ?? (video.seekable.length > 0 ? video.seekable.end(video.seekable.length - 1) : null);
  return edge === null ? 0 : Math.max(0, edge - video.currentTime);
}

/**
 * The app has no way to pause or rewind, so a video that falls too far behind (a long stall that the player
 * waited out, a throttled tab) is never wanted: every `intervalMs` while a Channel is tuned, if it is more than
 * `maxBehindSec` behind, jump to live.
 */
export function watchLiveEdge(options: {
  clock: { setTimer(run: () => void, ms: number): () => void };
  intervalMs: number;
  maxBehindSec: number;
  behindSec(): number;
  isActive(): boolean;
  goLive(): void;
}): () => void {
  const { clock, intervalMs, maxBehindSec } = options;
  let cancel = () => {};
  let stopped = false;
  const check = () => {
    if (stopped) return;
    if (options.isActive() && options.behindSec() > maxBehindSec) options.goLive();
    cancel = clock.setTimer(check, intervalMs);
  };
  cancel = clock.setTimer(check, intervalMs);
  return () => {
    stopped = true;
    cancel();
  };
}
