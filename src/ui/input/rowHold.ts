import { onCleanup } from 'solid-js';
import { createLongPress } from './longPress';

/** A finger held on a row this long opens its Opciones del canal. */
const HOLD_MS = 500;
/** A finger that moves more than this (CSS px) while held is scrolling, not pressing. */
const HOLD_SLOP_PX = 10;

const clock = {
  setTimer: (run: () => void, ms: number) => {
    const timer = setTimeout(run, ms);
    return () => clearTimeout(timer);
  },
};

let held = false;

/**
 * True once after a long press fired: the click that ends that press is not a choice (it would tune the row, or
 * count as a tap outside on the menu that just opened under the finger). The next finger down clears it.
 */
export function consumeHeld(): boolean {
  const was = held;
  held = false;
  return was;
}

/**
 * Pointer handlers for a row that opens its options when a finger stays on it (touch only: a mouse has ⋯ and
 * the right click). Lifting early or moving (a scroll) is not a press.
 */
export function createRowHold(onHold: () => void) {
  let from: { x: number; y: number } | null = null;
  const press = createLongPress({
    clock,
    holdMs: HOLD_MS,
    onShort: () => {},
    onLong: () => {
      held = true;
      window.addEventListener('pointerdown', () => (held = false), { capture: true, once: true });
      try {
        navigator.vibrate?.(15);
      } catch {
        /* no haptics here */
      }
      onHold();
    },
  });
  onCleanup(() => press.cancel());
  return {
    onPointerDown(event: PointerEvent) {
      if (event.pointerType === 'mouse') return;
      from = { x: event.clientX, y: event.clientY };
      press.down();
    },
    onPointerMove(event: PointerEvent) {
      if (from && Math.hypot(event.clientX - from.x, event.clientY - from.y) > HOLD_SLOP_PX) press.cancel();
    },
    onPointerUp: () => press.up(),
    onPointerCancel: () => press.cancel(),
  };
}
