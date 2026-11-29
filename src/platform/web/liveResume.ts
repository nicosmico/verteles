/** The slice of a `<video>` this needs. */
export interface ResumableVideo {
  readonly paused: boolean;
  addEventListener(type: string, listener: () => void): void;
  removeEventListener(type: string, listener: () => void): void;
}

/** The slice of `document` this needs. */
export interface ResumableDocument {
  readonly visibilityState: string;
  addEventListener(type: 'visibilitychange', listener: () => void): void;
  removeEventListener(type: 'visibilitychange', listener: () => void): void;
}

/**
 * The app has no pause button, yet browsers pause the video on their own: iPhone
 * Safari on leaving its native full screen, mobile browsers when the page goes to
 * the background, desktop when the Picture-in-Picture window closes. Whenever that
 * happens while a Channel is tuned, jump to live and play again.
 */
export function watchForStrayPause(options: {
  video: ResumableVideo;
  document: ResumableDocument;
  /** True while a Channel is tuned: the app's own `stop()` is not a stray pause. */
  isTuned(): boolean;
  goLive(): void;
  play(): Promise<unknown> | void;
}): () => void {
  const { video, document, isTuned, goLive } = options;

  const resume = () => {
    if (!isTuned() || !video.paused) return;
    goLive();
    // Autoplay policy may refuse: nothing to do but stay paused.
    void Promise.resolve()
      .then(() => options.play())
      .catch(() => {});
  };
  const onVisible = () => {
    if (document.visibilityState === 'visible') resume();
  };
  // A pause while hidden is the browser's background pause: coming back to the page resumes it.
  const onPause = () => {
    if (document.visibilityState === 'visible') resume();
  };

  video.addEventListener('webkitendfullscreen', resume);
  video.addEventListener('pause', onPause);
  document.addEventListener('visibilitychange', onVisible);
  return () => {
    video.removeEventListener('webkitendfullscreen', resume);
    video.removeEventListener('pause', onPause);
    document.removeEventListener('visibilitychange', onVisible);
  };
}
