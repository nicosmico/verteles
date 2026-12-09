#!/usr/bin/env node
// Builds Verteles Chile (ADR-0013): unites the Listas de origen with the table of data/chile/canales.json.
// Usage: node scripts/chile.mjs --local [--out <folder>]
//   --local   reads the example Listas saved as fixtures instead of downloading them (the only mode so far).
//   --out     where chile.m3u and chile.json (the report) go. Default: chile-out/ (ignored by git).
// This script only reads and writes files; the merge itself is src/domain/playlist/chileMerge.ts (pure TypeScript).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const FIXTURES = 'src/domain/playlist/fixtures';
const TABLE = 'data/chile/canales.json';

/** The Listas de origen in priority order, with the example file each one is read from in `--local`. */
export const ORIGINS = [
  { id: 'alplox', priority: 1, filter: 'country-tag', fixture: `${FIXTURES}/alplox-2026-11-26.m3u` },
  { id: 'iptv-org', priority: 2, filter: 'all', fixture: `${FIXTURES}/chile/iptv-org-cl-2026-12-09.m3u` },
  { id: 'free-tv', priority: 3, filter: 'chile-group', fixture: `${FIXTURES}/chile/free-tv-chile-2026-12-09.m3u8` },
];

/** The merge module, loaded through Vite because the domain is TypeScript with extensionless imports. */
async function loadMerge() {
  const server = await createServer({ root: ROOT, configFile: false, appType: 'custom', logLevel: 'error', server: { middlewareMode: true, hmr: false, watch: null } });
  try {
    return await server.ssrLoadModule('/src/domain/playlist/chileMerge.ts');
  } finally {
    await server.close();
  }
}

/** The text of `chile.m3u` and the report (`chile.json`) for Listas de origen given as text. */
export async function buildChile(origins, tableText) {
  const { mergeChile, parseChileTable, writeChileM3u } = await loadMerge();
  const { channels, report } = mergeChile(origins, parseChileTable(tableText));
  return { m3u: writeChileM3u(channels), report };
}

function parseArguments(args) {
  const options = { local: false, out: 'chile-out' };
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--local') options.local = true;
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
  const origins = ORIGINS.map(({ fixture, ...origin }) => ({ ...origin, text: readFileSync(new URL(fixture, `file://${ROOT}`), 'utf8') }));
  const { m3u, report } = await buildChile(origins, readFileSync(new URL(TABLE, `file://${ROOT}`), 'utf8'));
  mkdirSync(options.out, { recursive: true });
  writeFileSync(`${options.out}/chile.m3u`, m3u);
  writeFileSync(`${options.out}/chile.json`, JSON.stringify(report, null, 2) + '\n');
  const { canales, conVariasFuentes, fuentes, fuentesDistintas, http, posiblesDuplicados } = report;
  console.log(`${options.out}/chile.m3u: ${canales} Channels, ${conVariasFuentes} with 2+ Sources, ${fuentes} Sources (${fuentesDistintas} distinct, ${http} http)`);
  console.log(`${options.out}/chile.json: ${posiblesDuplicados.length} possible duplicates`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
