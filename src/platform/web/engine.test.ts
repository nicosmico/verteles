import { describe, expect, it } from 'vitest';
import { chooseEngine, isAppleBrowser, hostOf, looksBlockedByBrowser, nativeErrorBlocked, nativeFallbackAfter } from './engine';

describe('chooseEngine', () => {
  it('uses the browser own HLS first on Apple browsers, which handle it best (and lack MSE on older iPhones)', () => {
    expect(chooseEngine({ canPlayNative: true, apple: true })).toBe('native');
  });
  it('uses hls.js first elsewhere, even when the browser also plays HLS itself: it keeps the live edge in hand', () => {
    expect(chooseEngine({ canPlayNative: true, apple: false })).toBe('hls');
    expect(chooseEngine({ canPlayNative: false, apple: false })).toBe('hls');
  });
  it('uses hls.js on an Apple browser that cannot play HLS itself', () => {
    expect(chooseEngine({ canPlayNative: false, apple: true })).toBe('hls');
  });
});

describe('looksBlockedByBrowser', () => {
  const base = { type: 'networkError', details: 'manifestLoadError', responseCode: 0, online: true };
  it('is a network request that got no HTTP answer at all while the device is online', () => {
    expect(looksBlockedByBrowser(base)).toBe(true);
    expect(looksBlockedByBrowser({ ...base, details: 'levelLoadError' })).toBe(true);
    expect(looksBlockedByBrowser({ ...base, details: 'fragLoadError' })).toBe(true);
  });
  it('is not a server that answered (404, 500)', () => {
    expect(looksBlockedByBrowser({ ...base, responseCode: 404 })).toBe(false);
    expect(looksBlockedByBrowser({ ...base, responseCode: 500 })).toBe(false);
  });
  it('is not a device without network', () => {
    expect(looksBlockedByBrowser({ ...base, online: false })).toBe(false);
  });
  it('is not a timeout or a media error', () => {
    expect(looksBlockedByBrowser({ ...base, details: 'manifestLoadTimeOut' })).toBe(false);
    expect(looksBlockedByBrowser({ ...base, type: 'mediaError', details: 'bufferStalledError' })).toBe(false);
  });
});

describe('nativeFallbackAfter', () => {
  it('retries the same Source with the browser own HLS when hls.js failed before the first frame and the browser can play HLS', () => {
    expect(nativeFallbackAfter({ failedBeforeFirstFrame: true, canPlayNative: true, usedNative: false })).toBe(true);
  });
  it('does not when native was already the one that failed, the browser cannot, or the video had already played', () => {
    expect(nativeFallbackAfter({ failedBeforeFirstFrame: true, canPlayNative: true, usedNative: true })).toBe(false);
    expect(nativeFallbackAfter({ failedBeforeFirstFrame: true, canPlayNative: false, usedNative: false })).toBe(false);
    expect(nativeFallbackAfter({ failedBeforeFirstFrame: false, canPlayNative: true, usedNative: false })).toBe(false);
  });
});

describe('nativeErrorBlocked', () => {
  it('is not a decode or unsupported-source error: those are not CORS', () => {
    expect(nativeErrorBlocked(3)).toBe(false);
    expect(nativeErrorBlocked(4)).toBe(false);
  });
  it('is any other native failure (network, aborted, unknown)', () => {
    expect(nativeErrorBlocked(2)).toBe(true);
    expect(nativeErrorBlocked(1)).toBe(true);
    expect(nativeErrorBlocked(undefined)).toBe(true);
  });
});

describe('hostOf', () => {
  it('is the host of the URL, or null when it is not one', () => {
    expect(hostOf('https://a.example.com:8080/x.m3u8')).toBe('a.example.com:8080');
    expect(hostOf('nope')).toBeNull();
  });
});

describe('isAppleBrowser', () => {
  it('recognizes Safari on iPhone, iPad and Mac, and iOS Chrome', () => {
    expect(isAppleBrowser('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1')).toBe(true);
    expect(isAppleBrowser('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15')).toBe(true);
    expect(isAppleBrowser('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/120.0 Mobile/15E148 Safari/604.1')).toBe(true);
  });
  it('does not take Chrome, Edge or Firefox on Mac, Windows, Linux or Android for Apple', () => {
    expect(isAppleBrowser('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36')).toBe(false);
    expect(isAppleBrowser('Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36')).toBe(false);
    expect(isAppleBrowser('Mozilla/5.0 (X11; Linux x86_64; rv:120.0) Gecko/20100101 Firefox/120.0')).toBe(false);
  });
});
