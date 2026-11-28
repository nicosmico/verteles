import { describe, expect, it } from 'vitest';
import { initialInputMode, inputMode, swipeDirection } from './inputMode';

describe('input mode: the last kind of event decides', () => {
  it('a key means the remote (the keyboard counts as the remote on the web)', () => {
    expect(inputMode('key', 'web')).toBe('remote');
  });

  it('a mouse moving means the pointer', () => {
    expect(inputMode('pointer-move', 'web')).toBe('pointer');
  });

  it('a touch means touch', () => {
    expect(inputMode('touch', 'web')).toBe('touch');
  });

  it('on a TV it is always the remote, whatever the event', () => {
    expect(inputMode('key', 'tizen')).toBe('remote');
    expect(inputMode('pointer-move', 'tizen')).toBe('remote');
    expect(inputMode('touch', 'tizen')).toBe('remote');
  });
});

describe('initial input mode, before any event', () => {
  it('is the remote on a TV and on a computer', () => {
    expect(initialInputMode({ platform: 'tizen', coarsePointer: false })).toBe('remote');
    expect(initialInputMode({ platform: 'web', coarsePointer: false })).toBe('remote');
  });

  it('is touch where the main pointer is a finger', () => {
    expect(initialInputMode({ platform: 'web', coarsePointer: true })).toBe('touch');
  });
});

describe('swipe over the video', () => {
  it('up is the next Channel (▲) and down the previous one (▼)', () => {
    expect(swipeDirection({ dx: 0, dy: -80 })).toBe('up');
    expect(swipeDirection({ dx: 0, dy: 80 })).toBe('down');
  });

  it('needs at least 50 px', () => {
    expect(swipeDirection({ dx: 0, dy: -49 })).toBeNull();
    expect(swipeDirection({ dx: 0, dy: -50 })).toBe('up');
  });

  it('is vertical: a slanted drag that is mostly sideways is nothing', () => {
    expect(swipeDirection({ dx: 90, dy: -60 })).toBeNull();
    expect(swipeDirection({ dx: 30, dy: -60 })).toBe('up');
  });
});
