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
  /** The manifest answered 2xx and allows the web origin. */
  corsManifest?: boolean;
  /** First variant playlist of a master playlist, when it is one. */
  variantUrl?: string | null;
  variantStatus?: number | null;
  /** The variant playlist answered 2xx and allows the web origin; null when the manifest has no variants. */
  corsVariant?: boolean | null;
  /** The variant playlist's body starts with #EXTM3U; null when the manifest has no variants (or it did not answer). */
  variantManifest?: boolean | null;
  /** Where the manifest request ended up after redirects; null when it failed. */
  finalUrl?: string | null;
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
export function firstVariantUrl(text: string, base: string): string | null;
export function probe(entry: ProbeEntry, timeoutMs?: number, signal?: AbortSignal): Promise<ProbeResult>;
