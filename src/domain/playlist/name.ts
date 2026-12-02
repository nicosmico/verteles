const MAX_NAME = 40;
/** File and folder names that say nothing about the Lista. */
const GENERIC = new Set(['playlist', 'playlists', 'list', 'lista', 'listas', 'index', 'channels', 'canales', 'all', 'tv', 'iptv', 'main', 'master', 'heads', 'refs', 'raw', 'm3u']);

/**
 * The name proposed for a Lista from its URL: its file name, or the folder
 * before it when that says nothing, or the host. Empty while the URL is not
 * an address yet. The viewer edits it before saving.
 */
export function proposeName(url: string): string {
  let parsed: URL;
  try {
    parsed = new URL(url.trim());
  } catch {
    return '';
  }
  const segments = parsed.pathname.split('/').filter(Boolean).map(decode);
  for (let i = segments.length - 1; i >= 0; i--) {
    const stem = (segments[i] ?? '').replace(/\.(m3u8?|txt)$/i, '');
    if (stem && !GENERIC.has(stem.toLowerCase())) return limit(humanize(stem));
  }
  return limit(parsed.hostname.replace(/^www\./, ''));
}

function decode(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

/** "mi-lista_nueva" → "Mi lista nueva"; two or three letters ("cl") are a country: "CL". */
function humanize(stem: string): string {
  const words = stem.replace(/[-_.]+/g, ' ').trim();
  if (words.length <= 3) return words.toUpperCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function limit(name: string): string {
  return name.length > MAX_NAME ? name.slice(0, MAX_NAME).trimEnd() : name;
}
