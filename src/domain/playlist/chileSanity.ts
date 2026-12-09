import type { ChileReport } from './chileMerge';

/** The Lista may lose at most a fifth of its Channels between two runs; more than that means something upstream broke. */
export const MIN_CHANNEL_RATIO = 0.8;

export interface SanityResult {
  ok: boolean;
  /** Why the run must not be published, one sentence each (empty when `ok`). */
  problems: string[];
}

/**
 * The check the job runs before it publishes (ADR-0013): a bad run fails and Pages keeps the previous file.
 *
 * - Fewer Channels than 80 % of the previous run's report: a Lista de origen went empty or changed shape. With no previous
 *   report (the first run, or the site could not be read) there is nothing to compare with, so only an empty Lista fails.
 * - A Channel of the table with no Source: `mergeChile` leaves it out of the Lista, and it can only happen when every
 *   origin that brought it has vanished (an origin that fails but has a last good copy keeps its Sources). A Channel
 *   that only exists in the table, with no origin that ever listed it, would fail the job forever: take it out of the
 *   table (or add the alias that matches it) instead of silencing the check.
 */
export function checkChileSanity(report: Pick<ChileReport, 'canales' | 'tablaSinFuentes'>, previousChannels: number | null): SanityResult {
  const problems: string[] = [];
  if (report.canales === 0) problems.push('La Lista quedó sin Canales.');
  else if (previousChannels !== null && previousChannels > 0 && report.canales < previousChannels * MIN_CHANNEL_RATIO) {
    problems.push(`Quedaron ${report.canales} Canales y la corrida anterior tenía ${previousChannels}: es menos del ${MIN_CHANNEL_RATIO * 100} %.`);
  }
  if (report.tablaSinFuentes.length > 0) {
    problems.push(`Canales de la tabla sin ninguna Fuente (${report.tablaSinFuentes.length}): ${report.tablaSinFuentes.join(', ')}.`);
  }
  return { ok: problems.length === 0, problems };
}
