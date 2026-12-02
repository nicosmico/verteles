import type Hls from 'hls.js';
import type { PlayerEvent } from '../../domain/playback/tuner';
import type { Player } from '../types';
import { behindLive, MAX_BEHIND_LIVE_SEC, NATIVE_MAX_BEHIND_LIVE_SEC, watchLiveEdge } from './liveEdge';
import { watchForStrayPause } from './liveResume';
import { setNowPlaying } from './nowPlaying';
import { createVideoPresentation } from './videoPresentation';

/**
 * HTML5 video. Browsers that play HLS natively (Safari, iPhone) get the URL
 * directly; the rest use hls.js (light build: no DRM, subtitles or alternate
 * audio), loaded on first use and reused across Zappings so channel changes
 * skip its setup.
 */
export function createWebPlayer(container: HTMLElement): Player {
  const video = document.createElement('video');
  video.playsInline = true;
  video.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#000';
  container.appendChild(video);
  const presentation = createVideoPresentation(container, video);

  const playsHlsNatively = video.canPlayType('application/vnd.apple.mpegurl') !== '';
  let hls: Hls | null = null;
  let onEvent: ((event: PlayerEvent) => void) | null = null;
  let soundBlocked = false;
  const blockedListeners = new Set<(blocked: boolean) => void>();
  const setSoundBlocked = (blocked: boolean) => {
    if (soundBlocked === blocked) return;
    soundBlocked = blocked;
    blockedListeners.forEach((listener) => listener(blocked));
  };

  const emit = (event: PlayerEvent) => onEvent?.(event);
  // The first frame, and again each time data returns after a stall: the tuner tells them apart.
  video.addEventListener('playing', () => emit('playing'));
  video.addEventListener('waiting', () => emit('stalled'));
  // `stalled` also fires while data is merely slow to arrive and playback goes on: only a starved video is stalled.
  video.addEventListener('stalled', () => {
    if (video.readyState < HTMLMediaElement.HAVE_FUTURE_DATA) emit('stalled');
  });
  video.addEventListener('error', () => emit('error'));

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
    maxBehindSec: playsHlsNatively ? NATIVE_MAX_BEHIND_LIVE_SEC : MAX_BEHIND_LIVE_SEC,
    behindSec: () => behindLive(video, hlsLiveInfo()),
    isActive: () => onEvent !== null && !video.paused,
    goLive,
  });

  const useHls = async (url: string, handler: (event: PlayerEvent) => void) => {
    const { default: HlsJs } = await import('hls.js/light');
    if (onEvent !== handler) return; // A newer load() took over while hls.js was loading.
    if (!HlsJs.isSupported()) return handler('error');
    if (!hls) {
      const instance = new HlsJs();
      instance.attachMedia(video);
      instance.on(HlsJs.Events.ERROR, (_, data) => {
        if (!data.fatal) return;
        // A fatal error leaves hls.js unusable: start fresh on the next load.
        instance.destroy();
        if (hls === instance) hls = null;
        emit('error');
      });
      hls = instance;
    }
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
      liveEdgeWatcher.start();
      setNowPlaying(channelName);
      if (playsHlsNatively) {
        video.src = url;
        play();
      } else {
        void useHls(url, handler);
      }
    },
    stop,
    onSoundBlockedChange(listener) {
      blockedListeners.add(listener);
      return () => blockedListeners.delete(listener);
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
      hls?.destroy();
      hls = null;
      video.remove();
    },
  };
}
