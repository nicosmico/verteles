/** Storage key of the memory of Sources (one small record for every Lista). */
export const SOURCE_MEMORY = 'sources';

/** How many Channels it remembers; past that, the oldest are dropped. */
export const MAX_REMEMBERED = 200;

/**
 * What it saved: pairs of (channelRef, Source URL), oldest first. The channelRef holds the Lista and the
 * Identidad de canal, so the same Channel in two Listas never mixes.
 */
export type SourceRecord = Array<[string, string]>;

export interface SourceMemory {
  /** Reads what was saved; anything missing or damaged is ignored. Call it once, before the first tune. */
  load(stored: unknown): void;
  /** The Channel's Sources with the remembered one first and the rest in their usual order. */
  order(ref: string, sources: string[]): string[];
  /** `url` reached its first frame. `sources` are the Channel's Sources in their usual order. */
  played(ref: string, sources: string[], url: string): void;
  /** `url` failed to connect: if it was the remembered one, it is forgotten. */
  failed(ref: string, url: string): void;
}

/** Keeps the entries that have the right shape, the most recent `max`. */
function readRecord(stored: unknown, max: number): SourceRecord {
  if (!Array.isArray(stored)) return [];
  const record: SourceRecord = [];
  for (const entry of stored as unknown[]) {
    if (Array.isArray(entry) && typeof entry[0] === 'string' && typeof entry[1] === 'string') record.push([entry[0], entry[1]]);
  }
  return record.slice(-max);
}

/**
 * Remembers, per Channel of a Lista, the Source that reached its first frame, so the next tune tries it first
 * (the viewer's device and country decide what works, and nothing else knows). It calls `save` only when the
 * record changes. A Channel that plays on its usual first Source needs no entry, so zapping through Channels
 * that work as the Lista says writes nothing.
 */
export function createSourceMemory({ save, max = MAX_REMEMBERED }: { save(record: SourceRecord): void; max?: number }): SourceMemory {
  let record: SourceRecord = [];

  const indexOf = (ref: string) => record.findIndex(([saved]) => saved === ref);
  const change = (next: SourceRecord) => {
    record = next;
    save(record);
  };

  return {
    load(stored) {
      record = readRecord(stored, max);
    },
    order(ref, sources) {
      const index = indexOf(ref);
      const url = index < 0 ? undefined : record[index]![1];
      if (url === undefined || sources[0] === url || !sources.includes(url)) return sources;
      return [url, ...sources.filter((source) => source !== url)];
    },
    played(ref, sources, url) {
      const index = indexOf(ref);
      if (sources[0] === url) {
        if (index >= 0) change(record.filter((_, at) => at !== index));
        return;
      }
      if (index >= 0 && record[index]![1] === url) return;
      change([...record.filter((_, at) => at !== index), [ref, url]].slice(-max) as SourceRecord);
    },
    failed(ref, url) {
      const index = indexOf(ref);
      if (index < 0 || record[index]![1] !== url) return;
      change(record.filter((_, at) => at !== index));
    },
  };
}
