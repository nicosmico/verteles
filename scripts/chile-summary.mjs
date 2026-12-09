#!/usr/bin/env node
// The job summary of the Chile run: what chile.json says, as Markdown for $GITHUB_STEP_SUMMARY.
// Usage: node scripts/chile-summary.mjs <path to chile.json>
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const STATE_OF_ORIGIN = (o) => (!o.activa ? 'apagada' : o.copiaVieja ? 'copia vieja' : o.error ? 'falló, sin copia' : 'bajada');

/** The Markdown summary of a report (`chile.json`, ChileReport & { generadoEn }). */
export function chileSummary(report) {
  const { canales, conVariasFuentes, fuentes, fuentesDistintas, http, posiblesDuplicados, origenes, prueba } = report;
  const lines = [
    '## Verteles Chile',
    '',
    `- **Canales:** ${canales}, de ellos ${conVariasFuentes} con 2 o más Fuentes`,
    `- **Fuentes:** ${fuentes} (${fuentesDistintas} distintas, ${http} \`http\`)`,
  ];
  if (prueba) {
    lines.push(
      `- **Prueba de Fuentes:** ${prueba.ok} responden, ${prueba.geo} con bloqueo por país, ${prueba.falla} fallaron (${prueba.fallando} por 3 corridas seguidas o más), ${prueba.sinProbar} sin probar`,
      `- **Con CORS:** ${prueba.conCors} Fuentes`,
      `- **Canales sin ninguna Fuente viva:** ${prueba.canalesSinFuenteViva.length} (siguen en la Lista)`,
      `- _Probado ${prueba.desde}._`,
    );
  } else {
    lines.push('- **Prueba de Fuentes:** no se hizo en esta corrida');
  }
  lines.push(`- **Posibles duplicados:** ${posiblesDuplicados.length}`);

  const stale = origenes.filter((o) => o.activa && (o.copiaVieja || o.error));
  const staleText = stale.map((o) => `${o.id} (${o.copiaVieja ? `copia del ${o.descargadoEn}` : 'sin copia'}: ${o.error ?? 'sin detalle'})`).join('; ');
  lines.push(
    `- **Listas de origen con copia vieja o caídas:** ${stale.length === 0 ? 'ninguna' : staleText}`,
    '',
    '| Lista de origen | Estado | Canales | Fuentes |',
    '|---|---|--:|--:|',
    ...origenes.map((o) => `| ${o.id} | ${STATE_OF_ORIGIN(o)} | ${o.canales} | ${o.fuentes} |`),
    '',
  );
  return lines.join('\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const path = process.argv[2];
  if (!path) {
    console.error('Usage: node scripts/chile-summary.mjs <path to chile.json>');
    process.exit(1);
  }
  process.stdout.write(chileSummary(JSON.parse(readFileSync(path, 'utf8'))));
}
