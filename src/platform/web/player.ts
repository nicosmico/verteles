import type Hls from 'hls.js';
import type { PlayerEvent, SourceFailure } from '../../domain/playback/tuner';
import { formatScale, type ImageFormat } from '../../domain/picture/imageFormat';
import type { Player } from '../types';
import { chooseEngine, hostOf, isAppleBrowser, looksBlockedByBrowser, nativeErrorBlocked, nativeFallbackAfter } from './engine';
import { behindLive, MAX_BEHIND_LIVE_SEC, NATIVE_MAX_BEHIND_LIVE_SEC, watchLiveEdge } from './liveEdge';
import { watchForStrayPause } from './liveResume';
import { setNowPlaying } from './nowPlaying';
import { createVideoPresentation } from './videoPresentation';

/**
 * HTML5 video. Apple browsers (Safari, iPhone) get the URL directly; the rest use hls.js (light build: no DRM,
 * subtitles or alternate audio), loaded on first use and reused across Zappings so channel changes skip its setup.
 * Many stream servers send no CORS headers, which hls.js (XHR) cannot get past, and hls.js may also fail on a stream
 * the browser decodes fine: when a Source fails before its first frame and the browser plays HLS itself, the same
 * Source is retried natively (which loads media without CORS). Hosts found blocked go straight to native afterwards.
 */
export function createWebPlayer(container: HTMLElement): Player {
  const video = document.createElement('video');
  video.playsInline = true;
  video.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#000';
  container.appendChild(video);
  const presentation = createVideoPresentation(container, video);

  // Formato de imagen: the picture stays fitted (object-fit: contain) and a scale turns it into Estirar or Zoom.
  // A scale, not object-fit: Safari on the iPhone (also under Chrome there) keeps drawing the video unchanged when
  // object-fit changes on the fly. The box size comes from a ResizeObserver, so a key press never reads layout.
  let format: ImageFormat = 'original';
  let box = { width: 0, height: 0 };
  const applyFormat = () => {
    const { x, y } = formatScale(format, { width: video.videoWidth, height: video.videoHeight }, box);
    video.style.transform = x === 1 && y === 1 ? '' : `scale(${x}, ${y})`;
  };
  video.addEventListener('loadedmetadata', applyFormat);
  video.addEventListener('resize', applyFormat); // the stream changed its picture size
  const boxObserver =
    typeof ResizeObserver === 'function'
      ? new ResizeObserver(([entry]) => {
          if (!entry) return;
          box = { width: entry.contentRect.width, height: entry.contentRect.height };
          applyFormat();
        })
      : null;
  boxObserver?.observe(container);

  const canPlayNative = video.canPlayType('application/vnd.apple.mpegurl') !== '';
  const engine = chooseEngine({ canPlayNative, apple: isAppleBrowser(navigator.userAgent) });
  // Where this load is being played, and whether it is native only because hls.js was blocked.
  let usingNative = false;
  let nativeAfterBlock = false;
  let playedThisLoad = false;
  let hls: Hls | null = null;
  // Hosts whose requests hls.js could not make (no CORS), for the session: the next loads skip the wasted attempt.
  const blockedHosts = new Set<string>();
  let onEvent: ((event: PlayerEvent, failure?: SourceFailure) => void) | null = null;
  let soundBlocked = false;
  const blockedListeners = new Set<(blocked: boolean) => void>();
  const setSoundBlocked = (blocked: boolean) => {
    if (soundBlocked === blocked) return;
    soundBlocked = blocked;
    blockedListeners.forEach((listener) => listener(blocked));
  };

  const emit = (event: PlayerEvent, failure?: SourceFailure) => onEvent?.(event, failure);
  // The first frame, and again each time data returns after a stall: the tuner tells them apart.
  video.addEventListener('playing', () => {
    playedThisLoad = true;
    emit('playing');
  });
  video.addEventListener('waiting', () => emit('stalled'));
  // `stalled` also fires while data is merely slow to arrive and playback goes on: only a starved video is stalled.
  video.addEventListener('stalled', () => {
    if (video.readyState < HTMLMediaElement.HAVE_FUTURE_DATA) emit('stalled');
  });
  video.addEventListener('error', () =>
    emit('error', nativeAfterBlock && nativeErrorBlocked(video.error?.code) ? 'blocked' : undefined),
  );

  const play = () =>
    video.play().catch((error: DOMException) => {
      // Autoplay with sound needs a user gesture; muted playback is always allowed.
      if (error.name !== 'NotAllowedError') return;
      video.muted = true;
      setSoundBlocked(true);
      void video.play().catch(() => {});
    });

  // With hls.js, live is where it says (nowhere for a VOD or before the level loads: then there is nothing to jump to).
  const hlsLiveInfo = () =>
    hls && { liveSyncPosition: hls.liveSyncPosition, isLive: hls.levels[hls.currentLevel]?.details?.live === true };
  const goLive = () => {
    const info = hlsLiveInfo();
    if (info) {
      if (info.isLive && info.liveSyncPosition != null) video.currentTime = info.liveSyncPosition;
    } else if (!Number.isFinite(video.duration) && video.seekable.length > 0) {
      video.currentTime = video.seekable.end(video.seekable.length - 1);
    }
  };

  // The browser may pause the video on its own (background, leaving native full screen, closing the PiP window).
  const stopWatchingPauses = watchForStrayPause({
    video,
    document,
    isTuned: () => onEvent !== null,
    goLive,
    play: () => video.play(),
  });

  // The app stays live by itself: a video more than ~10 s past its normal live position jumps to the live edge.
  // hls.js reports that position (`liveSyncPosition`); native HLS only knows the end of what can be sought, so it
  // gets a wider margin. The checks run only while a Channel is loaded.
  const liveEdgeWatcher = watchLiveEdge({
    clock: {
      setTimer(run, ms) {
        const id = setTimeout(run, ms);
        return () => clearTimeout(id);
      },
    },
    intervalMs: 5000,
    get maxBehindSec() {
      return usingNative ? NATIVE_MAX_BEHIND_LIVE_SEC : MAX_BEHIND_LIVE_SEC;
    },
    behindSec: () => behindLive(video, hlsLiveInfo()),
    isActive: () => onEvent !== null && !video.paused,
    goLive,
  });

  const useNative = (url: string, afterBlock: boolean) => {
    // hls.js is attached to the video: let go of it before the browser takes the video over.
    hls?.destroy();
    hls = null;
    usingNative = true;
    nativeAfterBlock = afterBlock;
    video.src = url;
    play();
  };

  let currentUrl = '';

  const useHls = async (url: string, handler: typeof onEvent) => {
    const { default: HlsJs } = await import('hls.js/light');
    if (onEvent !== handler) return; // A newer load() took over while hls.js was loading.
    if (!HlsJs.isSupported()) return emit('error');
    if (!hls) {
      const instance = new HlsJs();
      instance.attachMedia(video);
      instance.on(HlsJs.Events.ERROR, (_, data) => {
        // A request that gets no answer before the first frame is a stream without CORS: no retry of hls.js will
        // change that, so decide now instead of after its backoff (the tuner gives each Source a few seconds).
        const early = !playedThisLoad;
        const blocked =
          early &&
          looksBlockedByBrowser({
            type: data.type,
            details: data.details,
            responseCode: data.response?.code,
            online: navigator.onLine,
          });
        if (!data.fatal && !blocked) return;
        // A fatal error leaves hls.js unusable: start fresh on the next load.
        instance.destroy();
        if (hls === instance) hls = null;
        const host = hostOf(currentUrl);
        if (blocked && host) blockedHosts.add(host);
        // Any fatal failure before the first frame may be hls.js's alone; only a blocked request counts as `blocked`.
        if (nativeFallbackAfter({ failedBeforeFirstFrame: early, canPlayNative, usedNative: usingNative })) {
          return useNative(currentUrl, blocked);
        }
        emit('error', blocked ? 'blocked' : undefined);
      });
      hls = instance;
    }
    currentUrl = url;
    hls.loadSource(url);
    play();
  };

  const stop = () => {
    liveEdgeWatcher.stop();
    onEvent = null;
    hls?.stopLoad();
    video.pause();
    video.removeAttribute('src');
  };

  return {
    presentation,
    load(url, handler, channelName) {
      onEvent = handler;
      playedThisLoad = false;
      usingNative = false;
      nativeAfterBlock = false;
      liveEdgeWatcher.start();
      setNowPlaying(channelName);
      const host = hostOf(url);
      if (engine === 'native') {
        useNative(url, false);
      } else if (canPlayNative && host && blockedHosts.has(host)) {
        useNative(url, true);
      } else {
        void useHls(url, handler);
      }
    },
    stop,
    onSoundBlockedChange(listener) {
      blockedListeners.add(listener);
      return () => blockedListeners.delete(listener);
    },
    setFormat(next) {
      format = next;
      applyFormat();
    },
    setMuted(muted) {
      video.muted = muted;
      if (muted || !soundBlocked) return;
      // Lifting the browser's block. Still refused (no user activation): stay silent and keep reporting it.
      if (!video.paused) return setSoundBlocked(false);
      video.play().then(
        () => setSoundBlocked(false),
        () => {
          video.muted = true;
          void video.play().catch(() => {});
        },
      );
    },
    destroy() {
      stop();
      stopWatchingPauses();
      blockedListeners.clear();
      presentation.destroy();
      boxObserver?.disconnect();
      hls?.destroy();
      hls = null;
      video.remove();
    },
  };
}
