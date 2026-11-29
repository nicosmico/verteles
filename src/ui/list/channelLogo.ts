import { createSignal } from 'solid-js';
import { logoCache } from './logoCache';

/**
 * Whether a Channel's logo can be shown: it has a URL that has not failed. On a failure, remembers the URL
 * for the whole session. Keyed by URL, so a row reused for another Channel starts clean.
 */
export function createChannelLogo(url: () => string | null) {
  const [failedHere, setFailedHere] = createSignal<string | null>(null);
  return {
    /** The URL to request, or null when the initial shows instead. */
    src(): string | null {
      const current = url();
      return current && failedHere() !== current && !logoCache.hasFailed(current) ? current : null;
    },
    onError() {
      const current = url();
      if (!current) return;
      logoCache.markFailed(current);
      setFailedHere(current);
    },
  };
}
