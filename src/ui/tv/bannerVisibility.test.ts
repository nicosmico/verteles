import { describe, expect, it } from 'vitest';
import { createBannerVisibility } from './bannerVisibility';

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
  const banner = createBannerVisibility({ clock, durationMs: 4000, onChange: (next) => (visible = next) });
  return { clock, banner, visible: () => visible };
}

describe('Banner de canal visibility', () => {
  it('shows for 4 seconds and then hides', () => {
    const { clock, banner, visible } = setup();

    banner.show();
    clock.advance(3999);
    expect(visible()).toBe(true);
    clock.advance(1);
    expect(visible()).toBe(false);
  });

  it('restarts the 4 seconds on every Zapping', () => {
    const { clock, banner, visible } = setup();
    banner.show();
    clock.advance(3000);

    banner.show();
    clock.advance(3000);

    expect(visible()).toBe(true);
  });

  it('stays while the Channel is connecting or unavailable, and hides 4 seconds after it settles', () => {
    const { clock, banner, visible } = setup();
    banner.show();
    banner.hold(true);

    clock.advance(20_000);
    expect(visible()).toBe(true);

    banner.hold(false);
    clock.advance(3999);
    expect(visible()).toBe(true);
    clock.advance(1);
    expect(visible()).toBe(false);
  });

  it('hide() hides at once, and a later show() works as before', () => {
    const { clock, banner, visible } = setup();
    banner.show();
    banner.hide();
    expect(visible()).toBe(false);

    banner.show();
    clock.advance(4000);
    expect(visible()).toBe(false);
  });

  it('hide() leaves the Banner on while it is held', () => {
    const { banner, visible } = setup();
    banner.hold(true);
    banner.hide();
    expect(visible()).toBe(true);
  });
});
