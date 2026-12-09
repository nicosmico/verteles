import type { ChileOrigin } from '../src/domain/playlist/chileMerge';

export const DOWNLOAD_TIMEOUT_MS: number;
export const MAX_BYTES: number;

/** An origin as `origenes.json` describes it, before its text is downloaded. */
export type OriginSpec = Pick<ChileOrigin, 'id' | 'priority' | 'filter'> & { url: string; active: boolean; license: string };

export interface DownloadOptions {
  fetch?: typeof fetch;
  timeoutMs?: number;
  maxBytes?: number;
  /** Fail when the text does not start with #EXTM3U. Default: true. */
  requireM3u?: boolean;
}

export function parseOrigins(text: string): OriginSpec[];
export function downloadText(url: string, options?: DownloadOptions): Promise<string>;
export function loadOrigins(
  origins: OriginSpec[],
  options: DownloadOptions & {
    /** The previous last good copy of an origin, or null when there is none. */
    lastGood: (id: string) => Promise<string | null>;
    previousDownloadedAt?: Record<string, string>;
    now?: string;
  },
): Promise<{ origins: ChileOrigin[]; copies: Array<{ id: string; text: string }> }>;
