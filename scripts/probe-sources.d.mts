export interface ProbeEntry {
  channel: string;
  url: string;
}
export interface ProbeResult extends ProbeEntry {
  /** HTTP status; null when the request failed (DNS, TLS, timeout). */
  status: number | null;
  error: string | null;
  /** `access-control-allow-origin` as sent, or null. */
  allowOrigin: string | null;
  contentType: string | null;
  /** The body starts with #EXTM3U. */
  manifest: boolean;
}
export interface ProbeSummary {
  total: number;
  okWithCors: number;
  okWithoutCors: number;
  unreachable: number;
}
export const ORIGIN: string;
export function parseEntries(m3u: string, country?: string | null): ProbeEntry[];
export function allowsOrigin(allowOrigin: string | null, origin?: string): boolean;
export function classify(result: ProbeResult): 'okWithCors' | 'okWithoutCors' | 'unreachable';
export function summarize(results: ProbeResult[]): { global: ProbeSummary; channels: Array<ProbeSummary & { channel: string }> };
export function probe(entry: ProbeEntry, timeoutMs?: number): Promise<ProbeResult>;
