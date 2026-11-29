/** The slice of `document` this needs. */
export interface VisibilityDocument {
  readonly visibilityState: string;
  addEventListener(type: 'visibilitychange', listener: () => void): void;
  removeEventListener(type: 'visibilitychange', listener: () => void): void;
}

/**
 * Pressing Home sends the app to the background but leaves AVPlay's video plane
 * dead: coming back shows black. Samsung's guidance is to release the player when
 * the page hides; a live HLS stream cannot be resumed (`suspend/restore` is
 * unreliable), so on return the Channel is tuned again from scratch.
 */
export function watchForHome(options: {
  document: VisibilityDocument;
  /** True while a Channel is tuned: the app's own `stop()` has nothing to bring back. */
  isTuned(): boolean;
  release(): void;
  retune(): void;
}): () => void {
  const { document, isTuned, release, retune } = options;
  let released = false;

  const onChange = () => {
    if (document.visibilityState === 'hidden') {
      if (!isTuned()) return;
      released = true;
      release();
    } else if (released) {
      released = false;
      retune();
    }
  };

  document.addEventListener('visibilitychange', onChange);
  return () => document.removeEventListener('visibilitychange', onChange);
}
