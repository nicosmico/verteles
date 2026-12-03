import { describe, expect, it } from 'vitest';
import { shouldRefit } from './refit';

const full = { width: 1920, height: 1080 };
const half = { width: 1920, height: 540 };

describe('shouldRefit', () => {
  it('keeps the scale when only the height shrinks while a field has focus on a TV', () => {
    expect(shouldRefit({ previous: full, next: half, inputFocused: true, keyboardOverlay: true })).toBe(false);
  });

  it('refits when the field loses focus', () => {
    expect(shouldRefit({ previous: full, next: half, inputFocused: false, keyboardOverlay: true })).toBe(true);
  });

  it('refits when the window returns to full size, even with focus', () => {
    expect(shouldRefit({ previous: full, next: full, inputFocused: true, keyboardOverlay: true })).toBe(true);
  });

  it('refits when the width changes too (a real resize)', () => {
    expect(shouldRefit({ previous: full, next: { width: 1280, height: 540 }, inputFocused: true, keyboardOverlay: true })).toBe(true);
  });

  it('always refits on the web', () => {
    expect(shouldRefit({ previous: full, next: half, inputFocused: true, keyboardOverlay: false })).toBe(true);
  });
});
