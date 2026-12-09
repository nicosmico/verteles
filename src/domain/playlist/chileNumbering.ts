/**
 * Numeración estable de Verteles Chile (ADR-0013, docs/specs/fase-5-chile-completo.md). A Channel's number comes from
 * `data/chile/numeracion.json`, never from its position in the Lista: it does not change, it is not reused and a Channel
 * that goes away keeps its number reserved. Like `chileMerge.ts`, it runs in the daily job and is not part of the app.
 * Pure TypeScript: the file's text comes in and goes out as text.
 *
 * The file is data the owner reads, so its fields are in Spanish.
 */

/** `data/chile/numeracion.json`: the source of truth of the numbers. */
export interface ChileNumbering {
  /** The number the next new Channel gets. It only grows, so a number is never reused. */
  siguiente: number;
  /** Clave of every Channel that ever had a number → its number. Includes the Channels that are away. */
  numeros: Record<string, number>;
}

/**
 * Numbers every Channel and puts them in number order. A Channel that has a number keeps it; a new one gets
 * `siguiente` (in the order given, so the first new one is the lowest) and goes last. The numbers of the Channels that
 * are not in `channels` stay in the returned numbering, reserved: they get them back if they return.
 */
export function assignNumbers<T extends { key: string }>(
  channels: T[],
  numbering: ChileNumbering,
): { channels: (T & { number: number })[]; numbering: ChileNumbering } {
  const numeros = { ...numbering.numeros };
  let next = numbering.siguiente;
  const numbered = channels.map((channel) => {
    let number = numeros[channel.key];
    if (number === undefined) {
      number = next++;
      numeros[channel.key] = number;
    }
    return { ...channel, number };
  });
  numbered.sort((a, b) => a.number - b.number);
  return { channels: numbered, numbering: { siguiente: next, numeros } };
}

/** Reads `numeracion.json`, refusing what would make a number repeat (a number two Channels share, a `siguiente` that is taken). */
export function parseChileNumbering(text: string): ChileNumbering {
  const raw = JSON.parse(text) as Partial<ChileNumbering> | null;
  const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value) && value > 0;
  if (!isNumber(raw?.siguiente)) throw new Error('numeracion.json: "siguiente" debe ser un número entero mayor que 0');
  const numeros = raw.numeros;
  if (typeof numeros !== 'object' || numeros === null || Array.isArray(numeros)) throw new Error('numeracion.json: "numeros" debe ser un objeto');
  const owners = new Map<number, string>();
  for (const [key, number] of Object.entries(numeros)) {
    if (!isNumber(number)) throw new Error(`numeracion.json: el número de "${key}" debe ser un entero mayor que 0`);
    const owner = owners.get(number);
    if (owner !== undefined) throw new Error(`numeracion.json: el número ${number} lo tienen "${owner}" y "${key}"`);
    if (number >= raw.siguiente) throw new Error(`numeracion.json: "siguiente" (${raw.siguiente}) debe ser mayor que todos los números (${key}: ${number})`);
    owners.set(number, key);
  }
  return { siguiente: raw.siguiente, numeros };
}

/** The text of `numeracion.json`: one Channel per line, in number order, so a commit shows only what changed. */
export function formatChileNumbering(numbering: ChileNumbering): string {
  const numeros = Object.fromEntries(Object.entries(numbering.numeros).sort(([, a], [, b]) => a - b));
  return JSON.stringify({ siguiente: numbering.siguiente, numeros }, null, 2) + '\n';
}

// ---------------------------------------------------------------------------------------------------------------
// The seed

/**
 * The Channels that go first, in the order the owner approved (09-12-2026): 1 Canal 13 · 2 Mega · 3 Chilevisión · 4 TVN ·
 * 5 La Red · 6 TV+ · 7 Telecanal · 8 UCV TV · 9 24 Horas · 10 T13 En Vivo · 11 Meganoticias · 12 CHV Noticias ·
 * 13 CNN Chile · 14 NTV · 15 TV Senado · 16 UChile TV · 17 TV Chile · 18 13 Prime · 19 13 Cultura · 20 13 Entretención ·
 * 21 13 Teleseries · 22 Mega 2 · 23 Mega Ficción · 24 Deportes13 · 25 CHV Deportes · 26 TVN 3. These are the claves of
 * `data/chile/canales.json`.
 */
export const PRINCIPAL_KEYS: readonly string[] = [
  'canal 13 (senal de pruebas) [cl]',
  'mega [cl]',
  'chilevision [cl]',
  'tvn [cl]',
  'la red [cl]',
  'tv+ [cl]',
  'telecanal [cl]',
  'ucv tv [cl]',
  '24 horas [cl]',
  't13 - teletrece [cl]',
  'meganoticias [cl]',
  'chv noticias [cl]',
  'cnn chile [cl]',
  'ntv [cl]',
  'tv senado [cl]',
  'u de chile tv [cl]',
  'tv chile [cl]',
  '13p [cl]',
  '13c [cl]',
  '13e [cl]',
  '13t [cl]',
  'mega 2 [cl]',
  'mega ficcion [cl]',
  'deportes13 [cl]',
  'chilevision deportes [cl]',
  'tvn 3 [cl]',
];

/** International pay brands (Disney, ESPN, TNT…): they carry a region in the name or are a brand no Chilean Channel uses. */
const PAY_SIGNAL =
  /\b(latin america|pacific|disney|espn|tnt|dsports|tooncast|telemundo|cinecanal|star channel|cartoon network|discovery|nickelodeon|nick jr|mtv|hgtv|tlc|lifetime|usa network|food network|comedy central|national geographic|tcm)\b/;

/** Whether a Channel is one of the pay signals of Latin America, which go after every other Channel. */
export function isPaySignal(name: string): boolean {
  return PAY_SIGNAL.test(
    name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase(),
  );
}

/** What the seed needs to know of a Channel of the merge, in the order the merge gives them. */
export interface SeedChannel {
  key: string;
  name: string;
  /** Id of the first Lista de origen that brought it. */
  origin: string;
}

/**
 * The first numbering, made once (`node scripts/chile.mjs --seed`) and committed: the principals in their approved
 * order, then the rest of the curated Lista (Alplox) in its order, then the Channels only the other Listas bring,
 * and last the pay signals of Latin America. From then on `assignNumbers` keeps it. It refuses a principal that the merge
 * does not have, so the order is never shifted without anyone noticing.
 */
export function seedChileNumbering(channels: SeedChannel[], options: { principals: readonly string[]; curatedOrigin: string }): ChileNumbering {
  const byKey = new Map(channels.map((channel) => [channel.key, channel]));
  const principals = options.principals.map((key) => {
    const channel = byKey.get(key);
    if (!channel) throw new Error(`seed: el canal principal "${key}" no está en la Lista armada`);
    return channel;
  });
  const isPrincipal = new Set(options.principals);
  const rest = channels.filter((channel) => !isPrincipal.has(channel.key));
  const curated = rest.filter((channel) => channel.origin === options.curatedOrigin);
  const others = rest.filter((channel) => channel.origin !== options.curatedOrigin);
  const ordered = [...principals, ...curated, ...others.filter((c) => !isPaySignal(c.name)), ...others.filter((c) => isPaySignal(c.name))];
  return { siguiente: ordered.length + 1, numeros: Object.fromEntries(ordered.map((channel, at) => [channel.key, at + 1])) };
}
