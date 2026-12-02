export type UrlResult = { ok: true; url: string } | { ok: false; reason: 'empty' | 'invalid' | 'duplicate' };

/**
 * Checks what the viewer typed as the URL of a Lista: not empty, http or
 * https (https is assumed when no scheme is typed: writing on a TV is slow),
 * and not already saved.
 */
export function parsePlaylistUrl(input: string, savedUrls: readonly string[]): UrlResult {
  const typed = input.trim();
  if (!typed) return { ok: false, reason: 'empty' };
  const hasScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(typed) || /^(file|ftp|data|javascript|mailto|blob):/i.test(typed);
  const url = hasScheme ? typed : `https://${typed}`;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return { ok: false, reason: 'invalid' };
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return { ok: false, reason: 'invalid' };
  if (savedUrls.includes(url)) return { ok: false, reason: 'duplicate' };
  return { ok: true, url };
}
