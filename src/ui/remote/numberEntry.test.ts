import { describe, expect, it } from 'vitest';
import { createNumberEntry } from './numberEntry';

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
  const jumps: number[] = [];
  const shown: Array<string | null> = [];
  const entry = createNumberEntry({ clock, pauseMs: 1500, onNumber: (n) => jumps.push(n), onChange: (text) => shown.push(text) });
  return { clock, entry, jumps, shown };
}

describe('number entry', () => {
  it('jumps 1.5 seconds after the last digit', () => {
    const { clock, entry, jumps } = setup();

    entry.digit(1);
    clock.advance(1000);
    entry.digit(2);
    clock.advance(1499);
    expect(jumps).toEqual([]);
    clock.advance(1);
    expect(jumps).toEqual([12]);
  });

  it('exposes the pending text and clears it after the jump', () => {
    const { clock, entry, shown } = setup();

    entry.digit(1);
    entry.digit(2);
    expect(entry.pending()).toBe('12');
    clock.advance(1500);

    expect(entry.pending()).toBe('');
    expect(shown).toEqual(['1', '12', null]);
  });

  it('jumps at once on the third digit', () => {
    const { entry, jumps } = setup();

    entry.digit(1);
    entry.digit(0);
    entry.digit(6);

    expect(jumps).toEqual([106]);
    expect(entry.pending()).toBe('');
  });

  it('jumps on confirm and then waits for nothing', () => {
    const { clock, entry, jumps } = setup();

    entry.digit(5);
    entry.confirm();
    clock.advance(5000);

    expect(jumps).toEqual([5]);
  });

  it('confirm with nothing typed does nothing', () => {
    const { entry, jumps } = setup();

    entry.confirm();

    expect(jumps).toEqual([]);
  });

  it('reads leading zeros as the number they spell', () => {
    const { entry, jumps } = setup();

    entry.digit(0);
    entry.digit(7);
    entry.confirm();

    expect(jumps).toEqual([7]);
  });

  it('reports a lone 0 as the invalid number 0', () => {
    const { entry, jumps } = setup();

    entry.digit(0);
    entry.confirm();

    expect(jumps).toEqual([0]);
  });

  it('cancel drops what was typed', () => {
    const { clock, entry, jumps } = setup();

    entry.digit(4);
    entry.cancel();
    clock.advance(5000);

    expect(jumps).toEqual([]);
    expect(entry.pending()).toBe('');
  });

  it('starts a fresh entry after a jump', () => {
    const { entry, jumps } = setup();

    entry.digit(1);
    entry.digit(2);
    entry.confirm();
    entry.digit(3);
    entry.confirm();

    expect(jumps).toEqual([12, 3]);
  });
});
