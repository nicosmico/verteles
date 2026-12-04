/** hls.js: how far past its own live sync position (which already leaves its safety margin) the video may fall. */
export const MAX_BEHIND_LIVE_SEC = 10;

/**
 * Native HLS (Safari) exposes no live sync position, only the end of what can be sought, and it normally plays
 * up to ~3 target durations behind that end (~30 s with 10 s segments). So the margin is wider: only a drift
 * past this many seconds from that end is a real one.
 */
export const NATIVE_MAX_BEHIND_LIVE_SEC = 40;

/** The slice of a `<video>` this needs. */
export interface LiveEdgeVideo {
  readonly currentTime: number;
  /** `Infinity` for a live stream, finite for a VOD. */
  readonly duration: number;
  readonly seekable: { readonly length: number; end(index: number): number };
}

/** What hls.js knows about live; `null` (no hls.js) means native HLS. */
export interface HlsLiveInfo {
  /** Where live is, already with hls.js' safety margin; null for a VOD or before the level has loaded. */
  liveSyncPosition: number | null;
  /** The loaded level is a live playlist. */
  isLive: boolean;
}

/**
 * Seconds the video is behind the live edge; 0 when there is no live edge to be behind (a VOD, or hls.js
 * still without a live position). Only native HLS falls back to the end of what can be sought.
 */
export function behindLive(video: LiveEdgeVideo, hls: HlsLiveInfo | null): number {
  let edge: number | null;
  if (hls) {
    edge = hls.isLive ? hls.liveSyncPosition : null;
  } else if (Number.isFinite(video.duration)) {
    edge = null;
  } else {
    edge = video.seekable.length > 0 ? video.seekable.end(video.seekable.length - 1) : null;
  }
  return edge === null ? 0 : Math.max(0, edge - video.currentTime);
}

/**
 * The app has no way to pause or rewind, so a video that falls too far behind (a long stall that the player
 * waited out, a throttled tab) is never wanted: every `intervalMs` after `start()` (a Channel is loaded), if it
 * is more than `maxBehindSec` behind, jump to live. `stop()` ends the checks until the next `start()`.
 */
export function watchLiveEdge(options: {
  clock: { setTimer(run: () => void, ms: number): () => void };
  intervalMs: number;
  /** Read at each check: it changes when playback moves from hls.js to the browser's own HLS. */
  readonly maxBehindSec: number;
  behindSec(): number;
  isActive(): boolean;
  goLive(): void;
}): { start(): void; stop(): void } {
  const { clock, intervalMs } = options;
  let cancel: (() => void) | null = null;
  const stop = () => {
    cancel?.();
    cancel = null;
  };
  const schedule = () => {
    cancel = clock.setTimer(check, intervalMs);
  };
  const check = () => {
    if (options.isActive() && options.behindSec() > options.maxBehindSec) options.goLive();
    schedule();
  };
  return {
    start() {
      stop();
      schedule();
    },
    stop,
  };
}
