import { describe, expect, it } from 'vitest';
import { createLogoCache } from './logoCache';

describe('logo cache', () => {
  it('knows nothing about a URL until it fails', () => {
    const cache = createLogoCache();
    expect(cache.hasFailed('https://x/a.png')).toBe(false);
  });

  it('remembers a URL that failed, and only that one', () => {
    const cache = createLogoCache();
    cache.markFailed('https://x/a.png');
    expect(cache.hasFailed('https://x/a.png')).toBe(true);
    expect(cache.hasFailed('https://x/b.png')).toBe(false);
  });

  it('marking twice changes nothing', () => {
    const cache = createLogoCache();
    cache.markFailed('https://x/a.png');
    cache.markFailed('https://x/a.png');
    expect(cache.hasFailed('https://x/a.png')).toBe(true);
  });
});
