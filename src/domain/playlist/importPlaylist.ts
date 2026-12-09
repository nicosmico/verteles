import type { Channel } from './channel';
import { cleanChannelName, qualityOf, translateCategory } from './iptvOrg';

export interface ImportOptions {
  /**
   * Keep only Channels of this País (e.g. "CL"). Without it every entry is kept:
   * Listas from other sources rarely carry the [CC] tag in the name.
   */
  country?: string;
  /**
   * The Lista comes from iptv-org: names lose their quality and flag suffixes, Grupos are shown in Spanish and the
   * same Channel in several qualities is one Channel whose Sources go best first (geo-blocked ones last).
   */
  iptvOrg?: boolean;
  /**
   * Web only: the Sources a Lista marks `verteles-cors="1"` (the stream server sends CORS headers, so the browser can
   * read it) go before the others of their Channel, each group in the Lista's order. The TV has no CORS limit and
   * leaves it off. Without the attribute in the Lista nothing moves.
   */
  corsFirst?: boolean;
  /**
   * Web served over https only: the `http:` Sources go after every `https:` one of their Channel (a browser blocks or
   * upgrades them on an https page, so they rarely play there), each group in the order it had. They are still tried
   * last, in case one plays. The TV and a page served over http leave it off.
   */
  httpLast?: boolean;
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

export interface Entry {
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
  // iptv-org only: how good each Source of a Channel is, to order them once the Lista is read.
  const ranks = new Map<Channel, { height: number; geoBlocked: boolean }[]>();
  // The `tvg-chno` the first entry of a Channel asks for, when it is a valid one.
  const asked = new Map<Channel, number>();
  // Web only: the Sources a browser can read (`verteles-cors`).
  const readable = new Set<string>();
  return {
    add(entry: Entry) {
      if (options.corsFirst && entry.attributes['verteles-cors'] === '1') readable.add(entry.url);
      const { name, country } = options.iptvOrg ? { name: cleanChannelName(entry.title), country: null } : splitTitle(entry.title);
      if (onlyCountry && country !== onlyCountry) return;
      const id = entry.attributes['tvg-id'];
      const key = options.iptvOrg && id ? id.replace(QUALITY_ID, '') : id || channelKey(name, country);
      const existing = channels.get(key);
      if (existing) {
        existing.sources.push(entry.url);
        ranks.get(existing)?.push(qualityOf(entry.title));
        return;
      }
      const group = entry.attributes['group-title'] ?? null;
      const channel: Channel = {
        key,
        number: channels.size + 1,
        name,
        logo: entry.attributes['tvg-logo'] ?? null,
        group: options.iptvOrg && group ? translateCategory(group) : group,
        country,
        sources: [entry.url],
      };
      channels.set(key, channel);
      const chno = parseChannelNumber(entry.attributes['tvg-chno']);
      if (chno !== null) asked.set(channel, chno);
      if (options.iptvOrg) ranks.set(channel, [qualityOf(entry.title)]);
    },
    channels: () => {
      for (const [channel, ranked] of ranks) {
        if (channel.sources.length > 1) channel.sources = orderSources(channel.sources, ranked);
      }
      const all = [...channels.values()];
      if (readable.size > 0) {
        for (const channel of all) {
          if (channel.sources.some((url) => readable.has(url))) channel.sources = firstThen(channel.sources, (url) => readable.has(url));
        }
      }
      if (options.httpLast) {
        for (const channel of all) {
          if (channel.sources.some(isHttp)) channel.sources = firstThen(channel.sources, (url) => !isHttp(url));
        }
      }
      return asked.size > 0 ? numberAsked(all, asked) : all;
    },
  };
}

/** The Sources that pass `first`, then the rest, each group in the order it had. */
function firstThen(sources: string[], first: (url: string) => boolean): string[] {
  return [...sources.filter(first), ...sources.filter((url) => !first(url))];
}

const isHttp = (url: string) => /^http:/i.test(url);

/** A `tvg-chno` is a positive whole number; anything else is as if the entry had none. */
function parseChannelNumber(value: string | undefined): number | null {
  if (!value || !/^\s*\d{1,6}\s*$/.test(value)) return null;
  const number = Number(value);
  return number > 0 ? number : null;
}

/**
 * Respects the `tvg-chno` of a Lista that carries them (Verteles Chile does): a Channel keeps its number, gaps
 * included, and the Channels go in number order. The first Channel to ask for a number gets it; one that repeats it,
 * or that asks for none, goes after the highest number, in the order of the Lista. Without a single `tvg-chno`
 * the Channels keep their position, as every other Lista does.
 */
function numberAsked(all: Channel[], asked: Map<Channel, number>): Channel[] {
  const taken = new Set<number>();
  const claimed = new Set<Channel>();
  let highest = 0;
  for (const channel of all) {
    const number = asked.get(channel);
    if (number === undefined || taken.has(number)) continue;
    taken.add(number);
    claimed.add(channel);
    channel.number = number;
    highest = Math.max(highest, number);
  }
  for (const channel of all) if (!claimed.has(channel)) channel.number = ++highest;
  return all.sort((a, b) => a.number - b.number);
}

/** The "@SD" or "@HD" that iptv-org puts after a channel's id says the quality, not the channel. */
const QUALITY_ID = /@(SD|HD|FHD|UHD|4K)$/i;

/** Sources that work before geo-blocked ones, then the best quality first; ties keep the Lista's order. */
function orderSources(sources: string[], ranked: { height: number; geoBlocked: boolean }[]): string[] {
  return sources
    .map((url, at) => ({ url, at, ...(ranked[at] as { height: number; geoBlocked: boolean }) }))
    .sort((a, b) => Number(a.geoBlocked) - Number(b.geoBlocked) || b.height - a.height || a.at - b.at)
    .map((s) => s.url);
}

/** "Televisión Ñuble" + "CL" → "television nuble [cl]". */
export function channelKey(name: string, country: string | null): string {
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

/** Entries one at a time, reading the text line by line without splitting it whole. Also used by the Verteles Chile merge job. */
export function* parseEntries(text: string): Generator<Entry> {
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
