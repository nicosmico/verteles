import type { PlatformName } from '../../platform/types';

/** How the viewer is using the app right now (ADR-0012). */
export type InputMode = 'remote' | 'pointer' | 'touch';

/** What the viewer just did. A key is the remote, or a keyboard standing in for it on the web. */
export type InputEvent = 'key' | 'pointer-move' | 'touch';

/**
 * The input mode is that of the last event received. A TV stays on the remote
 * whatever it reports (an air-mouse is not a reason to show buttons).
 */
export function inputMode(event: InputEvent, platform: PlatformName): InputMode {
  if (platform === 'tizen') return 'remote';
  if (event === 'pointer-move') return 'pointer';
  if (event === 'touch') return 'touch';
  return 'remote';
}

/**
 * The mode before any event: a screen whose main pointer is a finger starts
 * on touch (no key help on a phone's first screen); anything else, the remote.
 */
export function initialInputMode(options: { platform: PlatformName; coarsePointer: boolean }): InputMode {
  return options.platform === 'web' && options.coarsePointer ? 'touch' : 'remote';
}

/** Smallest vertical drag over the video that counts as a swipe, in CSS px. */
export const SWIPE_MIN_PX = 50;

/**
 * Reads a drag as a vertical swipe: `up` is the next Channel (▲), `down` the
 * previous one (▼). A drag that is mostly sideways, or too short, is nothing.
 */
export function swipeDirection(drag: { dx: number; dy: number }): 'up' | 'down' | null {
  if (Math.abs(drag.dy) < SWIPE_MIN_PX || Math.abs(drag.dy) < Math.abs(drag.dx)) return null;
  return drag.dy < 0 ? 'up' : 'down';
}
