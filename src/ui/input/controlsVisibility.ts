export interface ControlsClock {
  /** Runs `run` after `ms`; returns a function that cancels it. */
  setTimer(run: () => void, ms: number): () => void;
}

/**
 * When the controls (the pointer bar, or the buttons over the video on touch)
 * are on screen. With a mouse they appear on movement and go away after
 * `idleMs` without it; a tap pins them until the next tap (in full screen it times out like movement). Clock injected,
 * like the Banner's.
 */
export function createControlsVisibility(options: { clock: ControlsClock; idleMs: number; onChange(visible: boolean): void }) {
  const { clock, idleMs, onChange } = options;
  let visible = false;
  let cancelHide = () => {};

  const set = (next: boolean) => {
    if (next === visible) return;
    visible = next;
    onChange(next);
  };

  const show = () => {
    cancelHide();
    set(true);
    cancelHide = clock.setTimer(() => set(false), idleMs);
  };
  const hide = () => {
    cancelHide();
    set(false);
  };

  return {
    /** Movement: visible now, and again `idleMs` of stillness from now. */
    show,
    hide,
    /**
     * A tap: shown and kept, or hidden when already shown. With `autoHide`
     * (full screen, where only the video should stay) it is shown like
     * movement: it goes away by itself.
     */
    toggle(tap: { autoHide?: boolean } = {}) {
      if (visible) return hide();
      if (tap.autoHide) return show();
      cancelHide();
      set(true);
    },
  };
}
