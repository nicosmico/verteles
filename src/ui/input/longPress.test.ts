import { describe, expect, it } from 'vitest';
import { createLongPress } from './longPress';

function fakeClock() {
  let now = 0;
  let timers: Array<{ at: number; run: () => void }> = [];
  return {
    setTimer(run: () => void, ms: number) {
      const timer = { at: now + ms, run };
      timers.push(timer);
      return () => void (timers = timers.filter((t) => t !== timer));
    },
    advance(ms: number) {
      now += ms;
      const due = timers.filter((t) => t.at <= now);
      timers = timers.filter((t) => t.at > now);
      due.forEach((t) => t.run());
    },
  };
}

function setup() {
  const clock = fakeClock();
  const events: string[] = [];
  const press = createLongPress({ clock, holdMs: 800, onShort: () => events.push('short'), onLong: () => events.push('long') });
  return { clock, press, events };
}

describe('holding a key', () => {
  it('a press released before the hold time is a short press, reported on release', () => {
    const { clock, press, events } = setup();

    press.down();
    clock.advance(300);
    expect(events).toEqual([]);
    press.up();

    expect(events).toEqual(['short']);
  });

  it('a press held for the hold time is a long press, reported at once; releasing it does nothing more', () => {
    const { clock, press, events } = setup();

    press.down();
    clock.advance(800);
    expect(events).toEqual(['long']);
    press.up();

    expect(events).toEqual(['long']);
  });

  it('ignores the repeated key-downs the remote sends while the key is held', () => {
    const { clock, press, events } = setup();

    press.down();
    clock.advance(400);
    press.down();
    clock.advance(400);
    press.down();

    expect(events).toEqual(['long']);
  });

  it('a release without a press does nothing', () => {
    const { press, events } = setup();

    press.up();

    expect(events).toEqual([]);
  });
});

describe('cancelling a press', () => {
  it('a finger that moves away before the hold time is neither short nor long', () => {
    const { clock, press, events } = setup();
    press.down();
    clock.advance(300);
    press.cancel();
    clock.advance(2000);
    press.up();
    expect(events).toEqual([]);
  });

  it('can be pressed again afterwards', () => {
    const { clock, press, events } = setup();
    press.down();
    press.cancel();
    press.down();
    clock.advance(800);
    expect(events).toEqual(['long']);
  });
});
