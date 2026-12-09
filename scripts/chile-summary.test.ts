import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildChile, FIXTURE_OF } from './chile.mjs';
import { parseOrigins } from './chile-origins.mjs';
import { chileSummary } from './chile-summary.mjs';

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const origins = parseOrigins(read('data/chile/origenes.json')).map(({ url: _url, ...origin }) => ({
  ...origin,
  text: read(FIXTURE_OF[origin.id] as string),
  stale: false,
  downloadedAt: null,
  error: null,
}));
const table = read('data/chile/canales.json');
const numbering = read('data/chile/numeracion.json');

describe('chileSummary', () => {
  it('says Channels, Channels with 2+ Sources, Sources, possible duplicates and each Lista de origen', async () => {
    const { report } = await buildChile(origins, table, numbering);
    const text = chileSummary(report);

    expect(text).toContain(`**Canales:** ${report.canales}, de ellos ${report.conVariasFuentes} con 2 o más Fuentes`);
    expect(text).toContain(`**Posibles duplicados:** ${report.posiblesDuplicados.length}`);
    expect(text).toContain('no se hizo en esta corrida');
    expect(text).toContain('| alplox | bajada |');
    expect(text).toContain('**Listas de origen con copia vieja o caídas:** ninguna');
  });

  it('adds the probe counts, the CORS count and the Listas that run on an old copy', async () => {
    const prober = async (urls: string[]) => ({
      outcomes: new Map(urls.map((url, i) => [url, i % 3 === 0 ? { estado: 'ok' as const, cors: true } : { estado: 'falla' as const, cors: false }])),
      unprobed: 0,
    });
    const stale = origins.map((o) => (o.id === 'iptv-org' ? { ...o, stale: true, downloadedAt: '2026-12-08T07:00:00.000Z', error: 'HTTP 503' } : o));
    const { report } = await buildChile(stale, table, numbering, { prober });
    const text = chileSummary(report);

    expect(text).toContain(`**Con CORS:** ${report.prueba?.conCors} Fuentes`);
    expect(text).toContain(`${report.prueba?.ok} responden`);
    expect(text).toContain('iptv-org (copia del 2026-12-08T07:00:00.000Z: HTTP 503)');
    expect(text).toContain('| iptv-org | copia vieja |');
  });
});
