/**
 * Verteles Chile: unites the public Listas that carry Chilean Channels into one (ADR-0013). It runs in the daily job,
 * never in the app: nothing here is imported by the app's code, so no build carries it. Pure TypeScript, no network
 * and no files: the Listas come in as text and the Lista goes out as text.
 *
 * The same Channel under different names is told apart by a table (`data/chile/canales.json`): a name or an alias,
 * normalized, goes to its Channel; any other name creates a new Channel.
 */
import { channelKey, parseEntries, type Entry } from './importPlaylist';
import { cleanChannelName, qualityOf, translateCategory } from './iptvOrg';
import { assignNumbers, type ChileNumbering } from './chileNumbering';
import { healthGroup, summarizeProbe, type ProbeSummary, type SourceHealth } from './chileProbe';

/** Which entries of a Lista de origen belong to Chile. */
export type OriginFilter =
  /** Everything: the Lista is already Chile's (iptv-org `cl.m3u`). */
  | 'all'
  /** Only the names that end in `[CL]` (Alplox mixes countries in one Lista). */
  | 'country-tag'
  /** Only the Grupo `Chile` or `tvg-country="CL"` (Free-TV carries the whole world). */
  | 'chile-group';

/** A Lista de origen, already downloaded. A lower `priority` is read first and its Sources are tried first. */
export interface ChileOrigin {
  id: string;
  priority: number;
  filter: OriginFilter;
  text: string;
  /** `false` leaves the Lista out (its `text` is not read) but keeps it in the report. Default: `true`. */
  active?: boolean;
  /** The licence of the Lista, for the attribution in the report. */
  license?: string;
  /** The text is the last good copy because the download failed. */
  stale?: boolean;
  /** When `text` was downloaded (ISO date), as the report says it. */
  downloadedAt?: string | null;
  /** Why the download failed, when `stale`. */
  error?: string | null;
}

/*
 * The table and the report are data files the owner reads and edits, so their fields are in Spanish
 * (docs/specs/fase-5-chile-completo.md).
 */

/** A Channel the table knows: its clave never changes, whatever its name does. */
export interface ChileTableChannel {
  clave: string;
  nombre: string;
  /** Grupo in Spanish. Without it, the Grupo of the Lista de origen (translated). */
  grupo?: string;
  alias?: string[];
}

export interface ChileTable {
  canales: ChileTableChannel[];
  /** Names that are not wanted, whatever their spelling. */
  excluir?: string[];
  /**
   * Source URLs that are not wanted although their Channel is (e.g. a test signal with color bars listed as the
   * Channel). The only Sources the merge ever drops: every other Source is kept, at worst at the end.
   */
  excluirFuentes?: string[];
  /** Translation of a Grupo of a Lista de origen to Spanish, for the ones iptv-org's categories do not cover. */
  grupos?: Record<string, string>;
}

export interface MergedChannel {
  key: string;
  /** Número de canal, from `numeracion.json`: it does not change, and there are gaps where a Channel is away. */
  number: number;
  /** Id of the first Lista de origen that brought the Channel. */
  origin: string;
  name: string;
  group: string | null;
  logo: string | null;
  /** In the order they should be tried. */
  sources: string[];
}

export interface PossibleDuplicate {
  canales: [{ clave: string; nombre: string }, { clave: string; nombre: string }];
  /** `contiene`: one normalized name holds the other; `parecido`: they differ by a space or two letters. */
  motivo: 'contiene' | 'parecido';
}

/** What one Lista de origen gave the merged Lista (and where it came from), for the report. */
export interface OriginReport {
  id: string;
  prioridad: number;
  activa: boolean;
  /** For the attribution: what the Lista says about its use. */
  licencia: string | null;
  /** Channels that have at least one entry from this Lista. */
  canales: number;
  /** Sources in the Lista that this one brought first (a URL that two Listas share counts for the one read first). */
  fuentes: number;
  /** The Lista could not be downloaded in this run: its last good copy was used. */
  copiaVieja: boolean;
  /** When the text used was downloaded; null when unknown. */
  descargadoEn: string | null;
  error: string | null;
}

export interface ChileReport {
  canales: number;
  conVariasFuentes: number;
  /** Entries of the Lista: a URL that two Channels share counts for each. */
  fuentes: number;
  fuentesDistintas: number;
  http: number;
  /** Claves of the table that no Lista de origen had a Source for. They are left out of the Lista. */
  tablaSinFuentes: string[];
  posiblesDuplicados: PossibleDuplicate[];
  origenes: OriginReport[];
  /** Present when the Sources were probed. */
  prueba?: ProbeSummary;
  /** Present when the Sources were probed: what each URL answered. The next run reads the streaks from here. */
  fuentesProbadas?: Record<string, SourceHealth>;
}

/** What the probe found, for ordering the Sources and for the report. */
export interface ChileProbeResult {
  /** URL → health, as `updateHealth` made it. A URL that is not here counts as unknown. */
  health: Readonly<Record<string, SourceHealth>>;
  /** When the probe ran (ISO date). */
  probedAt: string;
}

export interface ChileMerge {
  /** In number order. */
  channels: MergedChannel[];
  report: ChileReport;
  /** The numbering with the numbers the new Channels got: the job writes it back to `numeracion.json`. */
  numbering: ChileNumbering;
}

// ---------------------------------------------------------------------------------------------------------------
// Names

const MARKS = /[ⒼⓈ]/gu;
const NUMBERED = /\s*\(\d+\)$/;
const ODD_QUALITY = /\s*\(\d{3,4}i\)$/;

/** The name of an entry as a viewer would read it: no `[CL]`, `(n)`, quality, flags or Free-TV marks. */
function displayName(title: string): string {
  let name = title.replace(MARKS, '').trim();
  for (let next = tidy(name); next !== name; next = tidy(name)) name = next;
  return name;
}

function tidy(name: string): string {
  return cleanChannelName(name).replace(NUMBERED, '').replace(ODD_QUALITY, '').trim();
}

/**
 * What decides that two names are the same Channel: lowercase, no accents, no `(n)`, quality, flags, `[CL]`, `HD`
 * or leading `Canal`, and punctuation as spaces ("T13 - Teletrece" → "t13 teletrece"; "TV+" → "tv plus").
 */
export function normalizeName(title: string): string {
  const words = displayName(title)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\+/g, ' plus ')
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word && word !== 'hd');
  if (words[0] === 'canal' && words.length > 1) words.shift();
  return words.join(' ');
}

/** The name a clave carries: "canal 13 (senal de pruebas) [cl]" → "canal 13 (senal de pruebas)". */
function nameOfKey(key: string): string {
  return key.replace(/\s*\[[a-z]{2}\]$/, '');
}

// ---------------------------------------------------------------------------------------------------------------
// The table

/** The names (normalized) that a table Channel answers to: its nombre, its alias and the name inside its clave. */
function tableNames(channel: ChileTableChannel): string[] {
  return [channel.nombre, ...(channel.alias ?? []), nameOfKey(channel.clave)].map(normalizeName);
}

/** Reads `canales.json`, refusing what would make the merge ambiguous (a repeated clave, a name of two Channels). */
export function parseChileTable(text: string): ChileTable {
  const raw: unknown = JSON.parse(text);
  const canales = (raw as { canales?: unknown } | null)?.canales;
  if (!Array.isArray(canales)) throw new Error('canales.json: "canales" debe ser una lista');
  const claves = new Set<string>();
  const owners = new Map<string, string>();
  canales.forEach((item: unknown, at) => {
    const channel = item as Partial<ChileTableChannel> | null;
    if (typeof channel?.clave !== 'string' || !channel.clave) throw new Error(`canales.json: al canal ${at + 1} le falta "clave"`);
    if (typeof channel.nombre !== 'string' || !channel.nombre) throw new Error(`canales.json: a "${channel.clave}" le falta "nombre"`);
    if (claves.has(channel.clave)) throw new Error(`canales.json: la clave "${channel.clave}" está repetida`);
    claves.add(channel.clave);
    for (const name of new Set(tableNames(channel as ChileTableChannel))) {
      const owner = owners.get(name);
      if (owner !== undefined) throw new Error(`canales.json: el nombre "${name}" lo reclaman "${owner}" y "${channel.clave}"`);
      owners.set(name, channel.clave);
    }
  });
  return raw as ChileTable;
}

// ---------------------------------------------------------------------------------------------------------------
// The merge

interface SourceInfo {
  url: string;
  /** Answered › unknown › failing for good (see `healthGroup`). */
  group: number;
  priority: number;
  height: number;
  geoBlocked: boolean;
  http: boolean;
  at: number;
}

interface Building {
  key: string;
  name: string;
  normalized: string;
  origin: string;
  group: string | null;
  fixedGroup: boolean;
  logo: string | null;
  sources: SourceInfo[];
  urls: Set<string>;
}

/**
 * Unites the Listas de origen, with the table, into Verteles Chile's Channels and a report to check them. The Channels
 * come numbered by `numbering` (see `assignNumbers`); without one, they are numbered from 1 in the order they are merged.
 */
export function mergeChile(
  origins: ChileOrigin[],
  table: ChileTable,
  numbering: ChileNumbering = { siguiente: 1, numeros: {} },
  probe?: ChileProbeResult,
): ChileMerge {
  const byName = new Map<string, ChileTableChannel>();
  for (const channel of table.canales) for (const name of tableNames(channel)) if (!byName.has(name)) byName.set(name, channel);
  const excluded = new Set((table.excluir ?? []).map(normalizeName));
  const excludedSources = new Set(table.excluirFuentes ?? []);
  const groups = new Map(Object.entries(table.grupos ?? {}).map(([from, to]) => [from.toLowerCase(), to]));
  const translate = (group: string) => groups.get(group.trim().toLowerCase()) ?? translateCategory(group);

  const building = new Map<string, Building>();
  const stats = new Map<string, { channels: Set<string>; sources: number }>();
  let at = 0;
  for (const origin of [...origins].sort((a, b) => a.priority - b.priority)) {
    const stat = { channels: new Set<string>(), sources: 0 };
    stats.set(origin.id, stat);
    if (origin.active === false) continue;
    for (const item of parseEntries(origin.text)) {
      if (!belongs(item, origin.filter) || excludedSources.has(item.url)) continue;
      const display = displayName(item.title);
      const normalized = normalizeName(item.title);
      if (!normalized || excluded.has(normalized)) continue;

      const known = byName.get(normalized);
      const id = known ? known.clave : `?${normalized}`;
      let channel = building.get(id);
      if (!channel) {
        channel = {
          key: known ? known.clave : channelKey(display, 'CL'),
          name: known ? known.nombre : display,
          normalized: known ? normalizeName(known.nombre) : normalized,
          origin: origin.id,
          group: known?.grupo ?? null,
          fixedGroup: Boolean(known?.grupo),
          logo: null,
          sources: [],
          urls: new Set(),
        };
        building.set(id, channel);
      }

      const originGroup = item.attributes['group-title'];
      if (!channel.fixedGroup && originGroup) {
        const translated = translate(originGroup);
        if (channel.group === null || (channel.group === OTHERS && translated !== OTHERS)) channel.group = translated;
      }
      if (!channel.logo) channel.logo = item.attributes['tvg-logo'] || null;
      stat.channels.add(id);
      if (channel.urls.has(item.url)) continue;
      channel.urls.add(item.url);
      stat.sources++;
      const { height, geoBlocked } = qualityOf(item.title);
      channel.sources.push({
        url: item.url,
        group: healthGroup(probe?.health[item.url]),
        priority: origin.priority,
        height,
        geoBlocked: geoBlocked || item.title.includes('Ⓖ'),
        http: !item.url.toLowerCase().startsWith('https:'),
        at: at++,
      });
    }
  }

  const merged = [...building.values()];
  const unnumbered = merged.map((c) => ({
    key: c.key,
    origin: c.origin,
    name: c.name,
    group: c.group,
    logo: c.logo,
    sources: [...c.sources].sort(bySource).map((s) => s.url),
  }));
  const numbered = assignNumbers(unnumbered, numbering);
  const report = reportOf(merged, numbered.channels, table, origins, stats);
  if (probe) {
    const health = Object.fromEntries(numbered.channels.flatMap((c) => c.sources).map((url) => [url, probe.health[url] ?? UNKNOWN]));
    report.prueba = summarizeProbe(health, numbered.channels, probe.probedAt);
    report.fuentesProbadas = health;
  }
  return { channels: numbered.channels, report, numbering: numbered.numbering };
}

const OTHERS = translateCategory('undefined');

const UNKNOWN: SourceHealth = { estado: 'sin probar', fallasSeguidas: 0, cors: false };

function belongs(item: Entry, filter: OriginFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'country-tag') return /\[CL\]\s*$/i.test(item.title);
  return item.attributes['group-title']?.toLowerCase() === 'chile' || item.attributes['tvg-country']?.toUpperCase() === 'CL';
}

/**
 * The Sources that answered, then the unknown ones, then the ones that keep failing; inside each, https before http
 * (the web cannot play http), the ones not marked geo-blocked first, then the Lista de origen's priority, the best
 * quality and the order they came in. Without a probe every Source is unknown, so only the second part counts.
 */
function bySource(a: SourceInfo, b: SourceInfo): number {
  return (
    a.group - b.group ||
    Number(a.http) - Number(b.http) ||
    Number(a.geoBlocked) - Number(b.geoBlocked) ||
    a.priority - b.priority ||
    b.height - a.height ||
    a.at - b.at
  );
}

// ---------------------------------------------------------------------------------------------------------------
// The report

function reportOf(
  merged: Building[],
  channels: MergedChannel[],
  table: ChileTable,
  origins: ChileOrigin[],
  stats: Map<string, { channels: Set<string>; sources: number }>,
): ChileReport {
  const withSources = new Set(channels.map((c) => c.key));
  const all = channels.flatMap((c) => c.sources);
  return {
    canales: channels.length,
    conVariasFuentes: channels.filter((c) => c.sources.length > 1).length,
    fuentes: all.length,
    fuentesDistintas: new Set(all).size,
    http: all.filter((url) => !url.toLowerCase().startsWith('https:')).length,
    tablaSinFuentes: table.canales.map((c) => c.clave).filter((clave) => !withSources.has(clave)),
    posiblesDuplicados: possibleDuplicates(merged),
    origenes: [...origins]
      .sort((a, b) => a.priority - b.priority)
      .map((origin) => ({
        id: origin.id,
        prioridad: origin.priority,
        activa: origin.active !== false,
        licencia: origin.license ?? null,
        canales: stats.get(origin.id)?.channels.size ?? 0,
        fuentes: stats.get(origin.id)?.sources ?? 0,
        copiaVieja: origin.stale === true,
        descargadoEn: origin.downloadedAt ?? null,
        error: origin.error ?? null,
      })),
  };
}

const MIN_LENGTH = 5;
const MIN_LENGTH_TO_DIFFER = 8;

/** Pairs of Channels that were not merged but whose names look alike. Deterministic: in the Lista's order. */
function possibleDuplicates(merged: Building[]): PossibleDuplicate[] {
  const found: PossibleDuplicate[] = [];
  for (let i = 0; i < merged.length; i++) {
    for (let j = i + 1; j < merged.length; j++) {
      const a = merged[i] as Building;
      const b = merged[j] as Building;
      const motivo = resemblance(a.normalized, b.normalized);
      if (motivo) found.push({ canales: [{ clave: a.key, nombre: a.name }, { clave: b.key, nombre: b.name }], motivo });
    }
  }
  return found;
}

function resemblance(a: string, b: string): PossibleDuplicate['motivo'] | null {
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  if (short.length >= MIN_LENGTH && ` ${long} `.includes(` ${short} `)) return 'contiene';
  // Without spaces, so "Solo TV" and "SoloTV" are the same; short names must be the same, longer ones may differ by two letters.
  const [x, y] = [a.replace(/ /g, ''), b.replace(/ /g, '')];
  if (x === y) return 'parecido';
  return Math.min(x.length, y.length) >= MIN_LENGTH_TO_DIFFER && editDistanceAtMost(x, y, 2) ? 'parecido' : null;
}

/** Whether two strings are `limit` edits (insert, delete or change a letter) apart or fewer. */
function editDistanceAtMost(a: string, b: string, limit: number): boolean {
  if (Math.abs(a.length - b.length) > limit) return false;
  let previous = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      const change = (previous[j - 1] as number) + (a[i - 1] === b[j - 1] ? 0 : 1);
      row.push(Math.min(change, (previous[j] as number) + 1, (row[j - 1] as number) + 1));
    }
    previous = row;
  }
  return (previous[b.length] as number) <= limit;
}

// ---------------------------------------------------------------------------------------------------------------
// The M3U

/**
 * The Lista in the format the importer reads: one entry per Source, the Channel's clave as `tvg-id` on all of them,
 * the Número de canal as `tvg-chno` (the Channels go in number order, with gaps), the name with `[CL]` so the Lista
 * keeps its País, and the Grupo in Spanish. A Source whose server let the web page's origin read it carries
 * `verteles-cors="1"` (the importer ignores attributes it does not know); the others carry nothing.
 */
export function writeChileM3u(channels: MergedChannel[], health: Readonly<Record<string, SourceHealth>> = {}): string {
  const lines = ['#EXTM3U'];
  for (const channel of channels) {
    const attributes = [
      `tvg-id="${attribute(channel.key)}"`,
      `tvg-chno="${channel.number}"`,
      ...(channel.logo ? [`tvg-logo="${attribute(channel.logo)}"`] : []),
      ...(channel.group ? [`group-title="${attribute(channel.group)}"`] : []),
    ].join(' ');
    for (const url of channel.sources) {
      const cors = health[url]?.cors ? ' verteles-cors="1"' : '';
      lines.push(`#EXTINF:-1 ${attributes}${cors},${channel.name} [CL]`, url);
    }
  }
  return lines.join('\n') + '\n';
}

/** The importer reads an attribute up to its next quote, so a quote cannot go inside one. */
function attribute(value: string): string {
  return value.replace(/"/g, "'");
}
