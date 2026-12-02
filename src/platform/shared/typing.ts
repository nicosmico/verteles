import type { RemoteKey } from '../../domain/remote/remoteKey';

/** Whether a key event comes from a text field: what is typed belongs to the field, not to the app's keys. */
export function isTypingTarget(target: EventTarget | null): boolean {
  const element = target as HTMLElement | null;
  if (!element || typeof element.tagName !== 'string') return false;
  return element.tagName === 'INPUT' || element.tagName === 'TEXTAREA' || element.isContentEditable === true;
}

/**
 * The RemoteKey a key means while a text field has focus. Letters, digits, ◀▶,
 * Backspace, "?" and the rest are the field's own (a digit must not jump to a
 * Channel, "?" must not open Diagnóstico); only the keys that move between
 * fields or leave the form still reach the app.
 */
export function keyWhileTyping(key: RemoteKey | null, raw: string): RemoteKey | null {
  if (raw === 'Backspace') return null;
  return key === 'Up' || key === 'Down' || key === 'Ok' || key === 'Back' ? key : null;
}

/** OK in a field is left to the browser: on a TV it is what opens the TV's own keyboard. */
export function leavesToField(key: RemoteKey | null, typing: boolean): boolean {
  return typing && (key === null || key === 'Ok');
}
