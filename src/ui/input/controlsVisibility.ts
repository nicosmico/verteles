export interface ControlsClock {
  /** Runs `run` after `ms`; returns a function that cancels it. */
  setTimer(run: () => void, ms: number): () => void;
}

/**
 * When the controls (the pointer bar, or the buttons over the video on touch)
 * are on screen. They appear on mouse movement or a tap and go away after
 * `idleMs` without it; a tap on shown controls hides them at once. Clock injected,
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
    isVisible: () => visible,
    /** A tap: shown like movement (it goes away by itself), or hidden at once when already shown. */
    toggle() {
      if (visible) return hide();
      show();
    },
  };
}
