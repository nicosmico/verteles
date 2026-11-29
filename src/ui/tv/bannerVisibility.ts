export interface BannerClock {
  /** Runs `run` after `ms`; returns a function that cancels it. */
  setTimer(run: () => void, ms: number): () => void;
}

/**
 * When the Banner de canal is on screen: for `durationMs` after each show()
 * (opening the app, Zapping, OK), and for as long as it is held (the Channel
 * is connecting or unavailable, where its information matters).
 */
export function createBannerVisibility(options: { clock: BannerClock; durationMs: number; onChange(visible: boolean): void }) {
  const { clock, durationMs, onChange } = options;
  let held = false;
  let cancelHide = () => {};

  const scheduleHide = () => {
    cancelHide();
    cancelHide = clock.setTimer(() => onChange(false), durationMs);
  };

  return {
    show() {
      onChange(true);
      if (!held) scheduleHide();
    },
    /** Away at once, unless held. */
    hide() {
      if (held) return;
      cancelHide();
      onChange(false);
    },
    hold(next: boolean) {
      if (next === held) return;
      held = next;
      if (held) {
        cancelHide();
        onChange(true);
      } else {
        scheduleHide();
      }
    },
  };
}
