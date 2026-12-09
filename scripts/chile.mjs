#!/usr/bin/env node
// Builds Verteles Chile (ADR-0013): unites the Listas de origen with the table of data/chile/canales.json.
// Usage: node scripts/chile.mjs --local [--out <folder>] [--seed]
//   --local   reads the example Listas saved as fixtures instead of downloading them (the only mode so far).
//   --out     where chile.m3u and chile.json (the report) go. Default: chile-out/ (ignored by git).
//   --seed    makes data/chile/numeracion.json once (the approved order, then Alplox, then the rest, pay signals last)
//             and stops. It refuses to overwrite an existing file: a number never changes after that.
// Every run reads data/chile/numeracion.json and, when new Channels got a number, writes it back (the job commits it).
// This script only reads and writes files; the merge itself is src/domain/playlist/chileMerge.ts (pure TypeScript).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const FIXTURES = 'src/domain/playlist/fixtures';
const TABLE = 'data/chile/canales.json';
const NUMBERING = 'data/chile/numeracion.json';
/** The curated Lista: its Channels come right after the principals in the first numbering. */
const CURATED_ORIGIN = 'alplox';

/** The Listas de origen in priority order, with the example file each one is read from in `--local`. */
export const ORIGINS = [
  { id: 'alplox', priority: 1, filter: 'country-tag', fixture: `${FIXTURES}/alplox-2026-11-26.m3u` },
  { id: 'iptv-org', priority: 2, filter: 'all', fixture: `${FIXTURES}/chile/iptv-org-cl-2026-12-09.m3u` },
  { id: 'free-tv', priority: 3, filter: 'chile-group', fixture: `${FIXTURES}/chile/free-tv-chile-2026-12-09.m3u8` },
];

/** The merge and numbering modules, loaded through Vite because the domain is TypeScript with extensionless imports. */
async function loadDomain() {
  const server = await createServer({ root: ROOT, configFile: false, appType: 'custom', logLevel: 'error', server: { middlewareMode: true, hmr: false, watch: null } });
  try {
    return {
      ...(await server.ssrLoadModule('/src/domain/playlist/chileMerge.ts')),
      ...(await server.ssrLoadModule('/src/domain/playlist/chileNumbering.ts')),
    };
  } finally {
    await server.close();
  }
}

/**
 * The text of `chile.m3u` and the report (`chile.json`) for Listas de origen given as text, and the numbering to write
 * back. With `numberingText` the Channels keep their numbers; without it (`seed`) they get the first numbering.
 */
export async function buildChile(origins, tableText, numberingText) {
  const domain = await loadDomain();
  const table = domain.parseChileTable(tableText);
  const numbering = numberingText === undefined ? seedNumbering(domain, origins, table) : domain.parseChileNumbering(numberingText);
  const { channels, report, numbering: updated } = domain.mergeChile(origins, table, numbering);
  return { m3u: domain.writeChileM3u(channels), report, numbering: updated, numberingText: domain.formatChileNumbering(updated) };
}

/** The first numbering: the principals in the approved order, then Alplox, then the rest. */
function seedNumbering(domain, origins, table) {
  const { channels } = domain.mergeChile(origins, table);
  return domain.seedChileNumbering(channels, { principals: domain.PRINCIPAL_KEYS, curatedOrigin: CURATED_ORIGIN });
}

function parseArguments(args) {
  const options = { local: false, seed: false, out: 'chile-out' };
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--local') options.local = true;
    else if (args[i] === '--seed') options.seed = true;
    else if (args[i] === '--out') options.out = args[++i];
    else throw new Error(`Unknown argument: ${args[i]}`);
  }
  return options;
}

async function main() {
  const options = parseArguments(process.argv.slice(2));
  if (!options.local) {
    console.error('Only --local works so far: downloading the Listas de origen is not built yet.');
    process.exitCode = 2;
    return;
  }
  const read = (path) => readFileSync(new URL(path, `file://${ROOT}`), 'utf8');
  const origins = ORIGINS.map(({ fixture, ...origin }) => ({ ...origin, text: read(fixture) }));
  const numberingPath = new URL(NUMBERING, `file://${ROOT}`);
  if (options.seed) {
    if (existsSync(numberingPath)) throw new Error(`${NUMBERING} already exists: the numbers are made once and never change`);
    const { numbering, numberingText } = await buildChile(origins, read(TABLE));
    writeFileSync(numberingPath, numberingText);
    console.log(`${NUMBERING}: seeded ${Object.keys(numbering.numeros).length} Channels, siguiente ${numbering.siguiente}`);
    return;
  }
  if (!existsSync(numberingPath)) throw new Error(`${NUMBERING} is missing: make it once with --seed`);
  const before = read(NUMBERING);
  const { m3u, report, numbering, numberingText } = await buildChile(origins, read(TABLE), before);
  mkdirSync(options.out, { recursive: true });
  writeFileSync(`${options.out}/chile.m3u`, m3u);
  writeFileSync(`${options.out}/chile.json`, JSON.stringify(report, null, 2) + '\n');
  if (numberingText !== before) {
    writeFileSync(numberingPath, numberingText);
    console.log(`${NUMBERING}: updated, siguiente ${numbering.siguiente}`);
  }
  const { canales, conVariasFuentes, fuentes, fuentesDistintas, http, posiblesDuplicados } = report;
  console.log(`${options.out}/chile.m3u: ${canales} Channels, ${conVariasFuentes} with 2+ Sources, ${fuentes} Sources (${fuentesDistintas} distinct, ${http} http)`);
  console.log(`${options.out}/chile.json: ${posiblesDuplicados.length} possible duplicates`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
