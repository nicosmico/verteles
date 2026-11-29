import type { VideoPresentation, VideoPresentationState } from '../types';

// What Safari adds to <video> (iPhone): its own full screen and presentation modes.
interface WebkitVideo extends HTMLVideoElement {
  webkitEnterFullscreen?(): void;
  webkitExitFullscreen?(): void;
  webkitSupportsPresentationMode?(mode: string): boolean;
  webkitSetPresentationMode?(mode: string): void;
  webkitPresentationMode?: string;
}
// What may be missing from a browser's <video> and document.
type MaybeLockableOrientation = { lock?: (orientation: 'landscape') => Promise<void> };
type MaybePictureInPictureVideo = { requestPictureInPicture?: () => Promise<unknown> };
type MaybePictureInPictureDocument = {
  pictureInPictureEnabled?: boolean;
  pictureInPictureElement?: Element | null;
  exitPictureInPicture?: () => Promise<void>;
};

/**
 * Full screen and Ventana flotante (Picture-in-Picture) for the web video. Only the video is seen in
 * full screen, never the page around it: through the Fullscreen API on the closest
 * `[data-fullscreen-root]` (the app's scaled canvas, which holds the Controls, the Banner and the
 * Selector, so they still work) or else on the `container`, or through the <video> own full screen
 * on an iPhone. On Android the phone turns to landscape while the video is in full screen. Declares only what this browser can do.
 */
export function createVideoPresentation(container: HTMLElement, video: HTMLVideoElement): VideoPresentation {
  const target = container.closest<HTMLElement>('[data-fullscreen-root]') ?? container;
  const webkit = video as WebkitVideo;
  const pipVideo = video as MaybePictureInPictureVideo;
  const doc = document as MaybePictureInPictureDocument;

  const pageFullscreen = typeof target.requestFullscreen === 'function' && document.fullscreenEnabled !== false;
  const videoFullscreen = !pageFullscreen && typeof webkit.webkitEnterFullscreen === 'function';
  const standardPip = doc.pictureInPictureEnabled === true && typeof pipVideo.requestPictureInPicture === 'function';
  const safariPip = !standardPip && typeof webkit.webkitSetPresentationMode === 'function' && webkit.webkitSupportsPresentationMode?.('picture-in-picture') === true;

  let iosFullscreen = false;
  const state = (): VideoPresentationState => ({
    fullscreen: document.fullscreenElement === target || webkit.webkitPresentationMode === 'fullscreen' || iosFullscreen,
    pictureInPicture: doc.pictureInPictureElement === video || webkit.webkitPresentationMode === 'picture-in-picture',
  });
  const listeners = new Set<(state: VideoPresentationState) => void>();
  const notify = () => listeners.forEach((listener) => listener(state()));
  const on = (target: EventTarget, type: string, handler: () => void) => {
    target.addEventListener(type, handler);
    return () => target.removeEventListener(type, handler);
  };
  // Android: full screen turns the phone to landscape, and leaving it gives the phone back its own orientation.
  let orientationLocked = false;
  const unlockOrientation = () => {
    if (!orientationLocked) return;
    orientationLocked = false;
    try {
      screen.orientation?.unlock();
    } catch {
      // Nothing to give back.
    }
  };
  const lockOrientation = () => {
    try {
      const locking = (screen.orientation as MaybeLockableOrientation | undefined)?.lock?.('landscape');
      locking?.then(
        () => {
          orientationLocked = true;
          if (document.fullscreenElement !== target) unlockOrientation(); // left before the lock took hold
        },
        () => {}, // Desktop and some browsers refuse: the layout of the current orientation applies.
      );
    } catch {
      // As above.
    }
  };
  const stops = [
    on(document, 'fullscreenchange', () => {
      if (document.fullscreenElement !== target) unlockOrientation();
      notify();
    }),
    on(video, 'enterpictureinpicture', notify),
    on(video, 'leavepictureinpicture', notify),
    on(video, 'webkitpresentationmodechanged', notify),
    on(video, 'webkitbeginfullscreen', () => ((iosFullscreen = true), notify())),
    on(video, 'webkitendfullscreen', () => ((iosFullscreen = false), notify())),
  ];

  // Leaving the page (a tab, minimizing) may float the video on its own, where the browser allows it.
  video.setAttribute('autopictureinpicture', '');
  // Leaving the page is not a click: Chrome may refuse (no gesture, a policy, nothing playing), and then it just stays put.
  const enterOnLeave = () => void pipVideo.requestPictureInPicture?.().catch(() => {});
  try {
    if (standardPip) navigator.mediaSession?.setActionHandler('enterpictureinpicture' as MediaSessionAction, enterOnLeave);
  } catch {
    // Only Chrome knows this action.
  }

  // The browser may refuse (no user gesture, a policy): nothing to do about it.
  const ignore = (done: Promise<unknown> | undefined) => void done?.catch(() => {});

  return {
    features: { videoFullscreen: pageFullscreen || videoFullscreen, pictureInPicture: standardPip || safariPip },
    toggleFullscreen() {
      try {
        if (pageFullscreen) {
          if (document.fullscreenElement) ignore(document.exitFullscreen());
          else target.requestFullscreen().then(lockOrientation, () => {});
        } else if (iosFullscreen) webkit.webkitExitFullscreen?.();
        else webkit.webkitEnterFullscreen?.();
      } catch {
        // iOS refuses before the video has loaded.
      }
    },
    togglePictureInPicture() {
      try {
        if (standardPip) {
          ignore(doc.pictureInPictureElement === video ? doc.exitPictureInPicture?.() : pipVideo.requestPictureInPicture?.());
        } else if (safariPip) {
          webkit.webkitSetPresentationMode?.(webkit.webkitPresentationMode === 'picture-in-picture' ? 'inline' : 'picture-in-picture');
        }
      } catch {
        // Not now: nothing playing yet.
      }
    },
    onChange(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    destroy() {
      stops.forEach((stop) => stop());
      listeners.clear();
      try {
        if (standardPip) navigator.mediaSession?.setActionHandler('enterpictureinpicture' as MediaSessionAction, null);
      } catch {
        // As above.
      }
    },
  };
}
