import type { Channel } from './channel';

export interface ImportOptions {
  /**
   * Keep only Channels of this País (e.g. "CL"). Without it every entry is kept:
   * Listas from other sources rarely carry the [CC] tag in the name.
   */
  country?: string;
}

export interface ChunkedImportOptions extends ImportOptions {
  /** Entries to process before giving the thread back. Defaults to {@link CHUNK_SIZE}. */
  chunkSize?: number;
  /** Gives the thread back so keys and frames can run; injected so tests control time. Defaults to a timer. */
  yieldThread?: () => Promise<void>;
  /** Parsing stops at the next chunk once it is aborted, rejecting with an AbortError. */
  signal?: { aborted: boolean };
}

export const CHUNK_SIZE = 200;

interface Entry {
  attributes: Record<string, string>;
  title: string;
  url: string;
}

/**
 * Parses an M3U Lista into its Channels. Entries with the same Identidad de
 * canal become one Channel whose Sources keep the Lista's order (ADR-0009);
 * the first entry of a Channel decides its position, name, logo and Grupo.
 */
export function importPlaylist(text: string, options: ImportOptions = {}): Channel[] {
  const importer = createImporter(options);
  for (const entry of parseEntries(text)) importer.add(entry);
  return importer.channels();
}

/**
 * The same as {@link importPlaylist}, but it gives the thread back after every
 * chunk of entries, so parsing thousands of Channels does not freeze the TV's
 * keys and frames.
 */
export async function importPlaylistInChunks(text: string, options: ChunkedImportOptions = {}): Promise<Channel[]> {
  const { chunkSize = CHUNK_SIZE, yieldThread = yieldToTimer, signal } = options;
  if (signal?.aborted) throw abortError();
  const importer = createImporter(options);
  let inChunk = 0;
  for (const entry of parseEntries(text)) {
    importer.add(entry);
    if (++inChunk < chunkSize) continue;
    inChunk = 0;
    await yieldThread();
    if (signal?.aborted) throw abortError();
  }
  return importer.channels();
}

function yieldToTimer(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function abortError(): Error {
  const error = new Error('Parsing aborted');
  error.name = 'AbortError';
  return error;
}

function createImporter(options: ImportOptions) {
  const onlyCountry = options.country?.toUpperCase();
  const channels = new Map<string, Channel>();
  return {
    add(entry: Entry) {
      const { name, country } = splitTitle(entry.title);
      if (onlyCountry && country !== onlyCountry) return;
      const key = entry.attributes['tvg-id'] || channelKey(name, country);
      const existing = channels.get(key);
      if (existing) {
        existing.sources.push(entry.url);
        return;
      }
      channels.set(key, {
        key,
        number: channels.size + 1,
        name,
        logo: entry.attributes['tvg-logo'] ?? null,
        group: entry.attributes['group-title'] ?? null,
        country,
        sources: [entry.url],
      });
    },
    channels: () => [...channels.values()],
  };
}

/** "Televisión Ñuble" + "CL" → "television nuble [cl]". */
function channelKey(name: string, country: string | null): string {
  const normalized = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ');
  return country ? `${normalized} [${country.toLowerCase()}]` : normalized;
}

/** "Atacama TV (2) [CL]" → name "Atacama TV", country "CL". */
function splitTitle(title: string): { name: string; country: string | null } {
  const tagged = /^(.*?)\s*\[([A-Za-z]{2})\]$/.exec(title);
  const withoutCountry = tagged?.[1] ?? title;
  const name = withoutCountry.replace(/\s*\(\d+\)$/, '');
  return { name, country: tagged?.[2]?.toUpperCase() ?? null };
}

/** Entries one at a time, reading the text line by line without splitting it whole. */
function* parseEntries(text: string): Generator<Entry> {
  let pending: Omit<Entry, 'url'> | null = null;
  let start = 0;
  while (start <= text.length) {
    let end = text.indexOf('\n', start);
    if (end === -1) end = text.length;
    const line = text.slice(start, end).trim();
    start = end + 1;
    if (line.startsWith('#EXTINF')) {
      pending = parseExtinf(line);
    } else if (pending && line && !line.startsWith('#')) {
      yield { ...pending, url: line };
      pending = null;
    }
  }
}

function parseExtinf(line: string): Omit<Entry, 'url'> {
  const comma = titleSeparator(line);
  const header = line.slice(0, comma);
  const attributes: Record<string, string> = {};
  for (const [, name, value] of header.matchAll(/([\w-]+)="([^"]*)"/g)) {
    if (name && value !== undefined) attributes[name] = value;
  }
  return { attributes, title: line.slice(comma + 1).trim() };
}

/** The comma that starts the title: the first one outside a quoted attribute value. */
function titleSeparator(line: string): number {
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    if (line[i] === '"') quoted = !quoted;
    else if (line[i] === ',' && !quoted) return i;
  }
  return line.length;
}
