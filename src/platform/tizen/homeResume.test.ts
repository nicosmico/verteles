import { describe, expect, it } from 'vitest';
import { watchForHome } from './homeResume';

function setup(options: { tuned?: boolean } = {}) {
  const listeners = new Set<() => void>();
  const document = {
    visibilityState: 'visible',
    addEventListener: (_: 'visibilitychange', fn: () => void) => listeners.add(fn),
    removeEventListener: (_: 'visibilitychange', fn: () => void) => listeners.delete(fn),
  };
  const calls: string[] = [];
  let tuned = options.tuned ?? true;
  const stop = watchForHome({
    document,
    isTuned: () => tuned,
    release: () => calls.push('release'),
    retune: () => calls.push('retune'),
  });
  const show = (state: 'hidden' | 'visible') => {
    document.visibilityState = state;
    listeners.forEach((fn) => fn());
  };
  return { calls, show, stop, listeners, setTuned: (value: boolean) => (tuned = value) };
}

describe('watchForHome', () => {
  it('releases the player when the app goes to the background', () => {
    const { calls, show } = setup();
    show('hidden');
    expect(calls).toEqual(['release']);
  });

  it('re-tunes when the app comes back after being released', () => {
    const { calls, show } = setup();
    show('hidden');
    show('visible');
    expect(calls).toEqual(['release', 'retune']);
  });

  it('does nothing while no Channel is tuned', () => {
    const { calls, show } = setup({ tuned: false });
    show('hidden');
    show('visible');
    expect(calls).toEqual([]);
  });

  it('does not re-tune on a visible event it did not release for', () => {
    const { calls, show } = setup();
    show('visible');
    expect(calls).toEqual([]);
  });

  it('re-tunes once per return', () => {
    const { calls, show } = setup();
    show('hidden');
    show('visible');
    show('visible');
    expect(calls).toEqual(['release', 'retune']);
  });

  it('stops listening', () => {
    const { calls, show, stop, listeners } = setup();
    stop();
    show('hidden');
    expect(listeners.size).toBe(0);
    expect(calls).toEqual([]);
  });
});
