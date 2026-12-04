/** The browser's own HLS (`video.src = url`) or hls.js. */
export type Engine = 'native' | 'hls';

/**
 * Apple browsers play HLS natively and best (older iPhones have no MSE for hls.js at all). Elsewhere hls.js goes
 * first even when the browser can also play HLS itself (Chrome): it knows the live edge, and the browser's own
 * HLS stays as the fallback for streams that send no CORS headers (see `nativeFallbackAfter`).
 */
export function chooseEngine(options: { canPlayNative: boolean; apple: boolean }): Engine {
  return options.canPlayNative && options.apple ? 'native' : 'hls';
}

/** The slice of an hls.js error this needs. */
export interface HlsFailure {
  type: string;
  details: string;
  /** HTTP status of the failed request; 0 when no answer reached the page. */
  responseCode: number | undefined;
  online: boolean;
}

const LOAD_ERRORS = new Set(['manifestLoadError', 'levelLoadError', 'fragLoadError']);

/** Whether this is an Apple browser (Safari and every iOS browser): the ones whose own HLS is the first choice. */
export function isAppleBrowser(userAgent: string): boolean {
  return /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && !/Chrome|Chromium|Edg|OPR|Firefox/.test(userAgent));
}

/**
 * A request that never got an HTTP answer while the device is online is, in a browser, a stream server that sends
 * no CORS headers (the page cannot even see the status). A 404, a timeout or no network are other failures.
 */
export function looksBlockedByBrowser(failure: HlsFailure): boolean {
  return (
    failure.type === 'networkError' &&
    LOAD_ERRORS.has(failure.details) &&
    failure.responseCode === 0 &&
    failure.online
  );
}

/**
 * The browser's own HLS loads media without CORS and has its own demuxers, so a Source hls.js could not start (blocked,
 * codec, bad manifest, append error...) may still play: retry the same Source before moving to the next one. Only
 * before the first frame: once it has played, a failure is the stream's, not the engine's.
 */
export function nativeFallbackAfter(options: { failedBeforeFirstFrame: boolean; canPlayNative: boolean; usedNative: boolean }): boolean {
  return options.failedBeforeFirstFrame && options.canPlayNative && !options.usedNative;
}

const MEDIA_ERR_DECODE = 3;
const MEDIA_ERR_SRC_NOT_SUPPORTED = 4;

/** A native attempt that failed to decode or to understand the stream is not the browser refusing to load it. */
export function nativeErrorBlocked(code: number | undefined): boolean {
  return code !== MEDIA_ERR_DECODE && code !== MEDIA_ERR_SRC_NOT_SUPPORTED;
}

/** The host of a stream URL, or null if it is not a URL. */
export function hostOf(url: string): string | null {
  try {
    return new URL(url).host;
  } catch {
    return null;
  }
}
