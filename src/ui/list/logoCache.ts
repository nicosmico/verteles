/**
 * Logo URLs that failed to load during this session. A VirtualList re-creates rows as it scrolls,
 * and every new `<img>` would ask for a broken URL again, flashing before the initial shows:
 * a known-failed URL renders the initial at once and is never requested again.
 */
export function createLogoCache() {
  const failed = new Set<string>();
  return {
    hasFailed: (url: string) => failed.has(url),
    markFailed: (url: string) => void failed.add(url),
  };
}

export const logoCache = createLogoCache();
