import { describe, expect, it } from 'vitest';
import { createControlsVisibility } from './controlsVisibility';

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
  let visible = false;
  const controls = createControlsVisibility({ clock, idleMs: 3000, onChange: (next) => (visible = next) });
  return { clock, controls, visible: () => visible };
}

describe('controls visibility', () => {
  it('show() appears and hides after 3 seconds without another show()', () => {
    const { clock, controls, visible } = setup();
    controls.show();
    expect(visible()).toBe(true);

    clock.advance(2999);
    expect(visible()).toBe(true);
    clock.advance(1);
    expect(visible()).toBe(false);
  });

  it('every show() restarts the wait (the mouse is still moving)', () => {
    const { clock, controls, visible } = setup();
    controls.show();
    clock.advance(2000);
    controls.show();
    clock.advance(2000);
    expect(visible()).toBe(true);
    clock.advance(1000);
    expect(visible()).toBe(false);
  });

  it('hide() hides at once and cancels the wait', () => {
    const { clock, controls, visible } = setup();
    controls.show();
    controls.hide();
    expect(visible()).toBe(false);

    controls.show();
    clock.advance(1000);
    controls.hide();
    clock.advance(5000);
    expect(visible()).toBe(false);
  });

  it('toggle() is a tap: it shows like show(), hiding by itself after 3 seconds', () => {
    const { clock, controls, visible } = setup();
    controls.toggle();
    expect(visible()).toBe(true);

    clock.advance(2999);
    expect(visible()).toBe(true);
    clock.advance(1);
    expect(visible()).toBe(false);
  });

  it('toggle() on shown controls hides them at once and cancels the wait', () => {
    const { clock, controls, visible } = setup();
    controls.toggle();
    controls.toggle();
    expect(visible()).toBe(false);

    controls.show();
    clock.advance(2999);
    controls.toggle();
    clock.advance(5000);
    expect(visible()).toBe(false);
  });
});
