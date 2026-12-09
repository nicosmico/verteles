#!/usr/bin/env node
// Builds Verteles Chile (ADR-0013): unites the Listas de origen (data/chile/origenes.json) with the table of
// data/chile/canales.json, probes the Sources and orders them.
// Usage: node scripts/chile.mjs [--local] [--no-probe] [--out <folder>] [--previous <folder or URL>] [--seed]
//   --local      reads the example Listas saved as fixtures instead of downloading them (no probe unless --probe).
//   --no-probe   does not ask the Sources' servers: the Sources keep the order the merge gives them.
//   --probe      probes even with --local.
//   --out        where chile.m3u, chile.json (the report) and origenes/<id>.m3u (the last good copies) go.
//                Default: chile-out/ (ignored by git).
//   --previous   where the previous run left its files: a folder, or the base URL of the published site (for example
//                https://nicosmico.github.io/verteles/chile). The report there brings the failure streaks of each
//                Source, and origenes/<id>.m3u the last good copy of each Lista de origen. Default: the --out folder,
//                so a job that restores the published `chile/` there needs nothing else.
//   --seed       makes data/chile/numeracion.json once (the approved order, then Alplox, then the rest, pay signals last)
//                and stops. It refuses to overwrite an existing file: a number never changes after that.
// Every run reads data/chile/numeracion.json and, when new Channels got a number, writes it back (the job commits it).
// Before it writes anything it runs the sanity check (src/domain/playlist/chileSanity.ts) against the previous report:
// when it fails the script writes nothing, prints why and exits with 1, so the job does not publish.
// This script only reads and writes files and talks to the network; the merge itself is src/domain/playlist/chileMerge.ts
// and the weighing of the probe src/domain/playlist/chileProbe.ts (pure TypeScript).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { downloadText, loadOrigins, parseOrigins } from './chile-origins.mjs';
import { probeSources } from './chile-probe.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const FIXTURES = 'src/domain/playlist/fixtures';
const ORIGINS = 'data/chile/origenes.json';
const TABLE = 'data/chile/canales.json';
const NUMBERING = 'data/chile/numeracion.json';
/** The curated Lista: its Channels come right after the principals in the first numbering. */
const CURATED_ORIGIN = 'alplox';

/** The example file each Lista de origen is read from in `--local`. */
export const FIXTURE_OF = {
  alplox: `${FIXTURES}/alplox-2026-11-26.m3u`,
  'iptv-org': `${FIXTURES}/chile/iptv-org-cl-2026-12-09.m3u`,
  'free-tv': `${FIXTURES}/chile/free-tv-chile-2026-12-09.m3u8`,
};

let domainPromise;
/** The merge, numbering and probe modules, loaded through Vite because the domain is TypeScript with extensionless imports. */
function loadDomain() {
  domainPromise ??= (async () => {
    const server = await createServer({ root: ROOT, configFile: false, appType: 'custom', logLevel: 'error', server: { middlewareMode: true, hmr: false, watch: null } });
    try {
      return {
        ...(await server.ssrLoadModule('/src/domain/playlist/chileMerge.ts')),
        ...(await server.ssrLoadModule('/src/domain/playlist/chileNumbering.ts')),
        ...(await server.ssrLoadModule('/src/domain/playlist/chileProbe.ts')),
        ...(await server.ssrLoadModule('/src/domain/playlist/chileSanity.ts')),
      };
    } finally {
      await server.close();
    }
  })();
  return domainPromise;
}

/**
 * The text of `chile.m3u` and the report (`chile.json`) for Listas de origen given as text, and the numbering to write
 * back. With `numberingText` the Channels keep their numbers; without it (`seed`) they get the first numbering.
 *
 * With `prober` (`(urls) => Promise<{ outcomes, unprobed }>`, see `probeSources`) the Sources are probed and ordered by
 * what they answered; `previousFailures` is the streak of each URL from the previous report. Without it they keep the
 * order of the merge and the report has no probe section.
 */
export async function buildChile(origins, tableText, numberingText, { prober, previousFailures = {}, now = new Date().toISOString() } = {}) {
  const domain = await loadDomain();
  const table = domain.parseChileTable(tableText);
  const numbering = numberingText === undefined ? seedNumbering(domain, origins, table) : domain.parseChileNumbering(numberingText);
  let merged = domain.mergeChile(origins, table, numbering);
  let health = {};
  if (prober) {
    const urls = new Set(merged.channels.flatMap((channel) => channel.sources));
    const { outcomes } = await prober([...urls]);
    health = domain.updateHealth(urls, outcomes, previousFailures);
    // Again, now that each Source has its state: the order of a Channel's Sources depends on it.
    merged = domain.mergeChile(origins, table, numbering, { health, probedAt: now });
  }
  const { channels, report, numbering: updated } = merged;
  return { m3u: domain.writeChileM3u(channels, health), report: { generadoEn: now, ...report }, numbering: updated, numberingText: domain.formatChileNumbering(updated) };
}

/** The first numbering: the principals in the approved order, then Alplox, then the rest. */
function seedNumbering(domain, origins, table) {
  const { channels } = domain.mergeChile(origins, table);
  return domain.seedChileNumbering(channels, { principals: domain.PRINCIPAL_KEYS, curatedOrigin: CURATED_ORIGIN });
}

function parseArguments(args) {
  const options = { local: false, seed: false, probe: null, out: 'chile-out', previous: null };
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--local') options.local = true;
    else if (args[i] === '--seed') options.seed = true;
    else if (args[i] === '--probe') options.probe = true;
    else if (args[i] === '--no-probe') options.probe = false;
    else if (args[i] === '--out') options.out = args[++i];
    else if (args[i] === '--previous') options.previous = args[++i];
    else throw new Error(`Unknown argument: ${args[i]}`);
  }
  options.previous ??= options.out;
  // Fixtures are not the real Sources, and a seed only numbers: neither asks the servers unless told to.
  options.probe ??= !options.local && !options.seed;
  return options;
}

/** A file of the previous run: from a folder or from the published site. Null when it is not there (a first run). */
async function readPrevious(previous, name) {
  if (/^https?:\/\//.test(previous)) {
    try {
      return await downloadText(`${previous.replace(/\/$/, '')}/${name}`, { maxBytes: 20 * 1024 * 1024, requireM3u: name.endsWith('.m3u') });
    } catch {
      return null;
    }
  }
  const path = `${previous}/${name}`;
  return existsSync(path) ? readFileSync(path, 'utf8') : null;
}

async function main() {
  const options = parseArguments(process.argv.slice(2));
  const domain = await loadDomain();
  const read = (path) => readFileSync(new URL(path, `file://${ROOT}`), 'utf8');
  const specs = parseOrigins(read(ORIGINS));
  const previous = domain.parsePreviousReport(await readPrevious(options.previous, 'chile.json'));

  let origins;
  let copies = [];
  if (options.local) {
    origins = specs.map(({ url: _url, ...origin }) => {
      if (origin.active && !FIXTURE_OF[origin.id]) throw new Error(`--local: no hay fixture para el origen "${origin.id}"`);
      return { ...origin, text: origin.active ? read(FIXTURE_OF[origin.id]) : '', stale: false, downloadedAt: null, error: null };
    });
  } else {
    ({ origins, copies } = await loadOrigins(specs, {
      fetch: globalThis.fetch,
      lastGood: (id) => readPrevious(options.previous, `origenes/${id}.m3u`),
      previousDownloadedAt: previous.downloadedAt,
    }));
    for (const origin of origins) if (origin.error) console.warn(`${origin.id}: ${origin.error}${origin.stale ? ' (se usa su última copia buena)' : ''}`);
  }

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
  const prober = options.probe ? (urls) => probeSources(urls) : undefined;
  const { m3u, report, numbering, numberingText } = await buildChile(origins, read(TABLE), before, { prober, previousFailures: previous.failures });

  // Nothing is written until the run is known to be good: a bad run leaves the files and the numbering as they were.
  if (previous.channels === null) console.warn('No previous report found: first run (or the site could not be read), so the 80 % check is skipped.');
  const sanity = domain.checkChileSanity(report, previous.channels);
  if (!sanity.ok) {
    for (const problem of sanity.problems) console.error(`Sanity check failed: ${problem}`);
    throw new Error('The run did not pass the sanity check: nothing is written and nothing should be published.');
  }

  mkdirSync(`${options.out}/origenes`, { recursive: true });
  writeFileSync(`${options.out}/chile.m3u`, m3u);
  writeFileSync(`${options.out}/chile.json`, JSON.stringify(report, null, 2) + '\n');
  // The last good copies go out with the report: the job publishes them, and the next run reads them back (--previous).
  for (const { id, text } of copies) writeFileSync(`${options.out}/origenes/${id}.m3u`, text);
  if (numberingText !== before) {
    writeFileSync(numberingPath, numberingText);
    console.log(`${NUMBERING}: updated, siguiente ${numbering.siguiente}`);
  }
  summarize(options, report);
}

function summarize(options, report) {
  const { canales, conVariasFuentes, fuentes, fuentesDistintas, http, posiblesDuplicados, origenes, prueba } = report;
  console.log(`${options.out}/chile.m3u: ${canales} Channels, ${conVariasFuentes} with 2+ Sources, ${fuentes} Sources (${fuentesDistintas} distinct, ${http} http)`);
  for (const o of origenes) {
    const state = !o.activa ? 'inactive' : o.copiaVieja ? 'OLD COPY' : o.error ? 'FAILED, no copy' : o.descargadoEn === null ? 'fixture' : 'downloaded';
    console.log(`  ${o.id.padEnd(9)} ${state.padEnd(15)} ${String(o.canales).padStart(3)} Channels, ${String(o.fuentes).padStart(3)} Sources  (${o.licencia ?? 'sin licencia'})`);
  }
  if (prueba) {
    console.log(`  probe ${prueba.probadoEn}: ${prueba.ok} ok, ${prueba.geo} geo, ${prueba.falla} failed (${prueba.fallando} for 3+ runs), ${prueba.sinProbar} not probed, ${prueba.conCors} with CORS`);
    console.log(`  ${prueba.canalesSinFuenteViva.length} Channels without a live Source (kept). Probed from: ${prueba.desde}`);
  } else {
    console.log('  Sources not probed (--no-probe or --local)');
  }
  console.log(`${options.out}/chile.json: ${posiblesDuplicados.length} possible duplicates`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
  // No connection of the probe or of a download may keep the process alive.
  process.exit(process.exitCode ?? 0);
}
