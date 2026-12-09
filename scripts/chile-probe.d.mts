import type { ProbeOutcome } from '../src/domain/playlist/chileProbe';
import type { ProbeResult } from './probe-sources.mjs';

export const PROBE_TIMEOUT_MS: number;
export const PROBE_CONCURRENCY: number;
export const PROBE_TOTAL_MS: number;

/** What a prober answers: the fields of `ProbeResult` that matter here. */
export type ProberResult = Pick<ProbeResult, 'status'> & Partial<ProbeResult>;
export type Prober = (url: string, options: { timeoutMs: number; signal: AbortSignal }) => Promise<ProberResult>;

export function outcomeOfProbe(result: ProberResult): ProbeOutcome;
export function probeSources(
  urls: Iterable<string>,
  options?: { prober?: Prober; concurrency?: number; timeoutMs?: number; totalMs?: number },
): Promise<{ outcomes: Map<string, ProbeOutcome>; unprobed: number }>;
