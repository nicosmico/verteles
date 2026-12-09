/**
 * Verteles Chile: what the daily job learns about each Source by asking its server (ADR-0013). Pure TypeScript, no
 * network: the script does the asking and hands the answers in as `ProbeOutcome`s. Nothing here removes a Source;
 * the answers only decide the order in which a Channel's Sources are tried.
 *
 * The job runs on GitHub's runners, outside Chile, so a server that only answers Chileans looks closed. That is why
 * a country block (`geo`) is never held against a Source, and a plain failure counts only after three in a row.
 */

/** What one request to a Source's manifest told: it answered (`ok`), it refuses this country (`geo`) or it is down (`falla`). */
export type ProbeState = 'ok' | 'geo' | 'falla';

export interface ProbeOutcome {
  estado: ProbeState;
  /** The manifest (and, for a master playlist, its first variant) lets the web page's origin read it: hls.js can load it. */
  cors: boolean;
}

/** What the report keeps about each Source. `sin probar` is a Source the probe did not get to in time (or was skipped). */
export interface SourceHealth {
  estado: ProbeState | 'sin probar';
  /** Runs in a row in which the Source failed (`falla`). Zero when it answered (even with a country block). */
  fallasSeguidas: number;
  cors: boolean;
}

/** A Source that failed this many runs in a row goes to the end of its Channel. */
export const FAILURES_TO_LAST = 3;

/** The three groups a Channel's Sources are sorted into, best first. */
export type HealthGroup = 0 | 1 | 2;

/** Answered › unknown (not probed, country block, or a failure that has not repeated) › failing for good. */
export function healthGroup(health: SourceHealth | undefined): HealthGroup {
  if (!health) return 1;
  if (health.estado === 'ok') return 0;
  // A Source the probe did not reach keeps the streak it had, so it stays last until it answers again.
  return health.fallasSeguidas >= FAILURES_TO_LAST ? 2 : 1;
}

/**
 * The health of every URL after this run. A Source that answered (or refused the country, which proves its server is
 * up) starts its streak over; a failure adds one to what the previous report had; a Source not probed keeps its streak.
 */
export function updateHealth(
  urls: Iterable<string>,
  outcomes: ReadonlyMap<string, ProbeOutcome>,
  previousFailures: Readonly<Record<string, number>> = {},
): Record<string, SourceHealth> {
  const health: Record<string, SourceHealth> = {};
  for (const url of urls) {
    const before = previousFailures[url] ?? 0;
    const outcome = outcomes.get(url);
    if (!outcome) health[url] = { estado: 'sin probar', fallasSeguidas: before, cors: false };
    else if (outcome.estado === 'falla') health[url] = { estado: 'falla', fallasSeguidas: before + 1, cors: false };
    else health[url] = { estado: outcome.estado, fallasSeguidas: 0, cors: outcome.estado === 'ok' && outcome.cors };
  }
  return health;
}

/** What the previous run left in `chile.json`, which the next run builds on. */
export interface PreviousReport {
  /** URL → runs in a row it failed. */
  failures: Record<string, number>;
  /** Origin id → when its last good copy was downloaded. */
  downloadedAt: Record<string, string>;
  /** How many Channels the previous Lista had; null when there is no readable report (the sanity check has nothing to compare with). */
  channels: number | null;
}

/**
 * Reads the previous `chile.json`. There is no previous report on the first run, and a damaged one must not stop the
 * job (the streaks start again from zero), so anything unreadable gives an empty result.
 */
export function parsePreviousReport(text: string | null | undefined): PreviousReport {
  const none: PreviousReport = { failures: {}, downloadedAt: {}, channels: null };
  if (!text) return none;
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return none;
  }
  const report = raw as { canales?: unknown; fuentesProbadas?: Record<string, { fallasSeguidas?: unknown }>; origenes?: Array<{ id?: unknown; descargadoEn?: unknown }> } | null;
  const failures: Record<string, number> = {};
  for (const [url, item] of Object.entries(report?.fuentesProbadas ?? {})) {
    const count = item?.fallasSeguidas;
    if (typeof count === 'number' && Number.isInteger(count) && count > 0) failures[url] = count;
  }
  const downloadedAt: Record<string, string> = {};
  for (const origin of Array.isArray(report?.origenes) ? report.origenes : []) {
    if (typeof origin?.id === 'string' && typeof origin.descargadoEn === 'string') downloadedAt[origin.id] = origin.descargadoEn;
  }
  const channels = typeof report?.canales === 'number' && Number.isInteger(report.canales) && report.canales >= 0 ? report.canales : null;
  return { failures, downloadedAt, channels };
}

/** Said in the report, so nobody reads a country block as a dead stream. */
export const PROBED_FROM = 'fuera de Chile (runner de GitHub): una Fuente que solo responde en Chile puede verse caída o bloqueada aquí';

export interface ProbeSummary {
  desde: string;
  /** When the probe ran. */
  probadoEn: string;
  fuentes: number;
  ok: number;
  geo: number;
  /** Failed in this run. */
  falla: number;
  /** Failed 3+ runs in a row: they go last in their Channel. */
  fallando: number;
  sinProbar: number;
  conCors: number;
  /** Claves of the Channels none of whose Sources answered. They stay in the Lista. */
  canalesSinFuenteViva: string[];
}

/** The numbers of the report, for the distinct URLs of the Lista. */
export function summarizeProbe(
  health: Readonly<Record<string, SourceHealth>>,
  channels: ReadonlyArray<{ key: string; sources: readonly string[] }>,
  probedAt: string,
): ProbeSummary {
  const all = Object.values(health);
  const count = (estado: SourceHealth['estado']) => all.filter((h) => h.estado === estado).length;
  return {
    desde: PROBED_FROM,
    probadoEn: probedAt,
    fuentes: all.length,
    ok: count('ok'),
    geo: count('geo'),
    falla: count('falla'),
    fallando: all.filter((h) => healthGroup(h) === 2).length,
    sinProbar: count('sin probar'),
    conCors: all.filter((h) => h.cors).length,
    canalesSinFuenteViva: channels.filter((c) => !c.sources.some((url) => health[url]?.estado === 'ok')).map((c) => c.key),
  };
}
