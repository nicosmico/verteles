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
 * The browser's own HLS loads media without CORS, so a Source hls.js could not load may still play: retry the
 * same Source before moving to the next one.
 */
export function nativeFallbackAfter(options: { blocked: boolean; canPlayNative: boolean; usedNative: boolean }): boolean {
  return options.blocked && options.canPlayNative && !options.usedNative;
}
