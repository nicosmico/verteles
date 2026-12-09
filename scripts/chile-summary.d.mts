import type { ChileReport } from '../src/domain/playlist/chileMerge';

/** The Markdown summary of the job (for `$GITHUB_STEP_SUMMARY`) from the report `chile.json`. */
export function chileSummary(report: ChileReport & { generadoEn: string }): string;
