import { describe, expect, it } from 'vitest';
import { isTypingTarget, keyWhileTyping, leavesToField } from './typing';

describe('keys while typing in a field', () => {
  it('digits, letters, ◀▶, "?" and F-keys are the field’s own', () => {
    for (const key of ['Digit5', 'Left', 'Right', 'Blue', 'ChannelUp', 'PlayPause', null] as const) {
      expect(keyWhileTyping(key, 'x')).toBeNull();
    }
  });

  it('Backspace edits the text instead of going Back', () => {
    expect(keyWhileTyping('Back', 'Backspace')).toBeNull();
    expect(keyWhileTyping('Back', 'Escape')).toBe('Back');
    expect(keyWhileTyping('Back', '10009')).toBe('Back');
  });

  it('Up, Down and OK still reach the form', () => {
    expect(keyWhileTyping('Up', 'ArrowUp')).toBe('Up');
    expect(keyWhileTyping('Down', 'ArrowDown')).toBe('Down');
    expect(keyWhileTyping('Ok', 'Enter')).toBe('Ok');
  });

  it('the browser keeps what the app does not take, and OK (it opens the TV’s keyboard)', () => {
    expect(leavesToField(null, true)).toBe(true);
    expect(leavesToField('Ok', true)).toBe(true);
    expect(leavesToField('Down', true)).toBe(false);
    expect(leavesToField('Ok', false)).toBe(false);
  });

  it('recognizes inputs and nothing else', () => {
    expect(isTypingTarget({ tagName: 'INPUT' } as unknown as EventTarget)).toBe(true);
    expect(isTypingTarget({ tagName: 'BUTTON' } as unknown as EventTarget)).toBe(false);
    expect(isTypingTarget(null)).toBe(false);
  });
});
