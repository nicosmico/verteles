import { describe, expect, it, vi } from 'vitest';
import { registerServiceWorker } from './serviceWorker';

function setup(options: { supported?: boolean; register?: () => Promise<unknown> } = {}) {
  const register = vi.fn(options.register ?? (() => Promise.resolve({})));
  let load: (() => void) | undefined;
  registerServiceWorker({
    serviceWorker: options.supported === false ? undefined : { register } as never,
    whenLoaded: (run) => (load = run),
  });
  return { register, finishLoading: () => load?.() };
}

describe('registerServiceWorker', () => {
  it('registers ./sw.js for its own folder, asking the network for fresh copies of it', () => {
    const { register, finishLoading } = setup();
    finishLoading();

    expect(register).toHaveBeenCalledOnce();
    expect(register).toHaveBeenCalledWith('./sw.js', { scope: './', updateViaCache: 'none' });
  });

  it('waits until the page has loaded, so it never competes with the app starting', () => {
    const { register } = setup();
    expect(register).not.toHaveBeenCalled();
  });

  it('does nothing in a browser without service workers', () => {
    const { register, finishLoading } = setup({ supported: false });
    finishLoading();
    expect(register).not.toHaveBeenCalled();
  });

  it('lets the app run when the browser refuses the worker (private window, insecure page)', async () => {
    const { register, finishLoading } = setup({ register: () => Promise.reject(new Error('SecurityError')) });
    expect(() => finishLoading()).not.toThrow();
    await Promise.resolve();
    expect(register).toHaveBeenCalledOnce();
  });
});
