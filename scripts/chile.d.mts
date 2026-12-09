import type { ChileOrigin, ChileReport } from '../src/domain/playlist/chileMerge';
import type { ProbeOutcome } from '../src/domain/playlist/chileProbe';

/** The example file of each Lista de origen, for `--local`. */
export const FIXTURE_OF: Record<string, string>;

export function buildChile(
  origins: ChileOrigin[],
  tableText: string,
  numberingText?: string,
  options?: {
    /** Asks the servers of these URLs (see `probeSources`); without it nothing is probed. */
    prober?: (urls: string[]) => Promise<{ outcomes: Map<string, ProbeOutcome>; unprobed: number }>;
    /** URL → runs in a row it failed, from the previous report. */
    previousFailures?: Record<string, number>;
    now?: string;
  },
): Promise<{ m3u: string; report: ChileReport & { generadoEn: string }; numbering: unknown; numberingText: string }>;
