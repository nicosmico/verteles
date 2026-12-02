export interface LongPressClock {
  /** Runs `run` after `ms`; returns a function that cancels it. */
  setTimer(run: () => void, ms: number): () => void;
}

/**
 * Tells a short press from a held key (mantener OK). A short press is only
 * known on release, so it is reported then; a long one as soon as the hold
 * time passes. Remotes repeat key-downs while held: those are ignored.
 */
export function createLongPress(options: { clock: LongPressClock; holdMs: number; onShort(): void; onLong(): void }) {
  const { clock, holdMs, onShort, onLong } = options;
  let state: 'idle' | 'pressed' | 'held' = 'idle';
  let cancelHold = () => {};

  return {
    down() {
      if (state !== 'idle') return;
      state = 'pressed';
      cancelHold = clock.setTimer(() => {
        state = 'held';
        onLong();
      }, holdMs);
    },
    up() {
      const was = state;
      state = 'idle';
      cancelHold();
      if (was === 'pressed') onShort();
    },
    /** The press stopped being one (a finger that moves is scrolling): neither short nor long. */
    cancel() {
      state = 'idle';
      cancelHold();
    },
  };
}
