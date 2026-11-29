import { describe, expect, it } from 'vitest';
import { createWheelScroller } from './wheel';

const pixels = (deltaY: number) => ({ deltaY, deltaMode: 0 });

describe('mouse wheel scrolling', () => {
  it('turns a notch into a couple of rows, down for positive deltas and up for negative ones', () => {
    const wheel = createWheelScroller(50);

    expect(wheel.rows(pixels(100))).toBe(2);
    expect(wheel.rows(pixels(-100))).toBe(-2);
  });

  it('accumulates the small deltas of a trackpad until they add up to a row', () => {
    const wheel = createWheelScroller(50);

    expect([20, 20, 20, 20, 20].map((delta) => wheel.rows(pixels(delta)))).toEqual([0, 0, 1, 0, 1]);
  });

  it('forgets what was left over when the direction changes', () => {
    const wheel = createWheelScroller(50);
    wheel.rows(pixels(40));

    expect(wheel.rows(pixels(-20))).toBe(0);
    expect(wheel.rows(pixels(-40))).toBe(-1);
  });

  it('reads line and page deltas (Firefox) as larger moves', () => {
    const wheel = createWheelScroller(50);

    expect(wheel.rows({ deltaY: 3, deltaMode: 1 })).toBe(2);
    expect(wheel.rows({ deltaY: 1, deltaMode: 2 })).toBeGreaterThan(5);
  });
});
