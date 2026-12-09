import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  mergeChile,
  normalizeName,
  parseChileTable,
  writeChileM3u,
  type ChileOrigin,
  type ChileTable,
} from './chileMerge';
import { importPlaylist } from './importPlaylist';

const m3u = (...lines: string[]) => ['#EXTM3U', ...lines].join('\n');
const entry = (title: string, url: string, attributes = '') => [`#EXTINF:-1${attributes}, ${title}`, url];

const alplox = (...lines: string[]): ChileOrigin => ({ id: 'alplox', priority: 1, filter: 'country-tag', text: m3u(...lines) });
const iptvOrg = (...lines: string[]): ChileOrigin => ({ id: 'iptv-org', priority: 2, filter: 'all', text: m3u(...lines) });
const freeTv = (...lines: string[]): ChileOrigin => ({ id: 'free-tv', priority: 3, filter: 'chile-group', text: m3u(...lines) });

const noTable: ChileTable = { canales: [] };

describe('normalizeName', () => {
  it('lowercases and drops accents, (n) suffixes and the country tag', () => {
    expect(normalizeName('Televisión Ñuble (2) [CL]')).toBe('television nuble');
  });

  it('drops the quality and the flags of iptv-org and Free-TV', () => {
    expect(normalizeName('Canal 9 Bio-Bio Television (1080p) [Not 24/7]')).toBe('9 bio bio television');
    expect(normalizeName('TVN3 (1080p) [Geo-blocked]')).toBe('tvn3');
    expect(normalizeName('Vision Plus TV (1080i)')).toBe('vision plus tv');
    expect(normalizeName('Chilevisión Ⓖ')).toBe('chilevision');
    expect(normalizeName('NTV Ⓢ')).toBe('ntv');
  });

  it('drops HD and a leading "Canal", but keeps the number', () => {
    expect(normalizeName('Chilevisión HD')).toBe('chilevision');
    expect(normalizeName('Canal 13')).toBe('13');
    expect(normalizeName('TNT Sports Premium HD')).toBe('tnt sports premium');
    expect(normalizeName('Antofagasta Canal TV')).toBe('antofagasta canal tv');
  });

  it('replaces punctuation by spaces and reads + as plus', () => {
    expect(normalizeName('T13 - Teletrece')).toBe('t13 teletrece');
    expect(normalizeName('Stgo.TV')).toBe('stgo tv');
    expect(normalizeName('TV+')).toBe('tv plus');
    expect(normalizeName('Canal 5 Pto. Montt')).toBe('5 pto montt');
  });
});

describe('mergeChile', () => {
  it('matches the name or an alias of the table, whatever the Lista calls it', () => {
    const table: ChileTable = {
      canales: [{ clave: 't13 - teletrece [cl]', nombre: 'T13 En Vivo', grupo: 'Noticias', alias: ['T13 - Teletrece', 'T13 en vivo'] }],
    };
    const { channels } = mergeChile(
      [
        alplox(...entry('T13 - Teletrece [CL]', 'https://alplox.example/t13.m3u8')),
        iptvOrg(...entry('T13 En Vivo (1080p)', 'https://iptv.example/t13.m3u8')),
        freeTv(...entry('T13 en vivo', 'https://free.example/t13.m3u8', ' group-title="Chile"')),
      ],
      table,
    );

    expect(channels).toHaveLength(1);
    expect(channels[0]).toMatchObject({
      key: 't13 - teletrece [cl]',
      name: 'T13 En Vivo',
      group: 'Noticias',
      sources: ['https://alplox.example/t13.m3u8', 'https://iptv.example/t13.m3u8', 'https://free.example/t13.m3u8'],
    });
  });

  it('matches the name that the clave itself carries, so a table entry never misses its own Alplox entry', () => {
    const table: ChileTable = { canales: [{ clave: 'canal 13 (senal de pruebas) [cl]', nombre: 'Canal 13' }] };
    const { channels } = mergeChile([alplox(...entry('Canal 13 (Señal de Pruebas) [CL]', 'https://a.example/13.m3u8'))], table);

    expect(channels).toMatchObject([{ key: 'canal 13 (senal de pruebas) [cl]', name: 'Canal 13' }]);
  });

  it('creates a new Channel for an unknown name, with the key the importer gives it today', () => {
    const { channels } = mergeChile(
      [
        alplox(...entry('Televisión Ñuble (1) [CL]', 'https://a.example/1.m3u8', ' group-title="general"')),
        iptvOrg(...entry('Television Nuble (720p)', 'https://b.example/1.m3u8')),
      ],
      noTable,
    );

    expect(channels).toMatchObject([
      { key: 'television nuble [cl]', name: 'Televisión Ñuble', sources: ['https://a.example/1.m3u8', 'https://b.example/1.m3u8'] },
    ]);
  });

  it('drops the Channels of `excluir`, by any spelling', () => {
    const { channels } = mergeChile(
      [alplox(...entry('Radio Mala [CL]', 'https://a.example/1.m3u8'), ...entry('TVN [CL]', 'https://a.example/2.m3u8')), iptvOrg(...entry('radio MALA (720p)', 'https://b.example/1.m3u8'))],
      { canales: [], excluir: ['Radio Mala'] },
    );

    expect(channels.map((c) => c.name)).toEqual(['TVN']);
  });

  it('drops the Sources of `excluirFuentes` (a test signal), keeping the Channel and its other Sources', () => {
    const { channels } = mergeChile(
      [
        alplox(...entry('Canal 13 (Señal de Pruebas) [CL]', 'https://test.example/bars.m3u8')),
        iptvOrg(...entry('Canal 13 (Chile)', 'https://iptv.example/13.m3u8'), ...entry('Canal 13 (Chile)', 'https://test.example/bars.m3u8')),
      ],
      {
        canales: [{ clave: 'canal 13 (senal de pruebas) [cl]', nombre: 'Canal 13', alias: ['Canal 13 (Chile)', 'Canal 13 (Señal de Pruebas)'] }],
        excluirFuentes: ['https://test.example/bars.m3u8'],
      },
    );

    expect(channels.map((c) => [c.key, c.name, c.sources])).toEqual([['canal 13 (senal de pruebas) [cl]', 'Canal 13', ['https://iptv.example/13.m3u8']]]);
  });

  it('merges the Sources of one Channel without repeating a URL', () => {
    const { channels, report } = mergeChile(
      [
        alplox(...entry('Mega (1) [CL]', 'https://same.example/mega.m3u8'), ...entry('Mega (2) [CL]', 'https://alplox.example/mega2.m3u8')),
        iptvOrg(...entry('Mega (Chile) (1080p)', 'https://same.example/mega.m3u8'), ...entry('Mega', 'https://iptv.example/mega.m3u8')),
      ],
      { canales: [{ clave: 'mega [cl]', nombre: 'Mega', alias: ['Mega (Chile)'] }] },
    );

    expect(channels[0]?.sources).toEqual(['https://same.example/mega.m3u8', 'https://alplox.example/mega2.m3u8', 'https://iptv.example/mega.m3u8']);
    expect(report).toMatchObject({ canales: 1, fuentes: 3, conVariasFuentes: 1 });
  });

  it('puts https before http, then the Lista de origen priority, then the best quality', () => {
    const { channels } = mergeChile(
      [
        iptvOrg(
          ...entry('Canal X (480p)', 'https://iptv.example/480.m3u8'),
          ...entry('Canal X (1080p)', 'http://iptv.example/1080.m3u8'),
          ...entry('Canal X (1080p)', 'https://iptv.example/1080.m3u8'),
        ),
        alplox(...entry('Canal X [CL]', 'http://alplox.example/x.m3u8'), ...entry('Canal X (2) [CL]', 'https://alplox.example/x.m3u8')),
      ],
      noTable,
    );

    expect(channels[0]?.sources).toEqual([
      'https://alplox.example/x.m3u8',
      'https://iptv.example/1080.m3u8',
      'https://iptv.example/480.m3u8',
      'http://alplox.example/x.m3u8',
      'http://iptv.example/1080.m3u8',
    ]);
  });

  it('puts the geo-blocked Sources after the others of the same kind of URL', () => {
    const { channels } = mergeChile(
      [
        iptvOrg(...entry('Canal Y (1080p) [Geo-blocked]', 'https://iptv.example/geo.m3u8'), ...entry('Canal Y (720p)', 'https://iptv.example/ok.m3u8')),
        freeTv(...entry('Canal Y Ⓖ', 'https://free.example/g.m3u8', ' group-title="Chile"')),
      ],
      noTable,
    );

    expect(channels[0]?.sources).toEqual(['https://iptv.example/ok.m3u8', 'https://iptv.example/geo.m3u8', 'https://free.example/g.m3u8']);
  });

  it('reads the Lista de origen by priority, not by the order they are given', () => {
    const { channels } = mergeChile(
      [iptvOrg(...entry('Zeta TV (720p)', 'https://b.example/z.m3u8')), alplox(...entry('Zeta TV [CL]', 'https://a.example/z.m3u8', ' tvg-logo="https://a.example/z.png"'))],
      noTable,
    );

    expect(channels[0]).toMatchObject({ name: 'Zeta TV', logo: 'https://a.example/z.png', sources: ['https://a.example/z.m3u8', 'https://b.example/z.m3u8'] });
  });

  it('keeps the order of first appearance, Alplox first', () => {
    const { channels } = mergeChile(
      [
        iptvOrg(...entry('Beta (720p)', 'https://b.example/1.m3u8'), ...entry('Alfa (720p)', 'https://b.example/2.m3u8')),
        alplox(...entry('Gamma [CL]', 'https://a.example/1.m3u8'), ...entry('Alfa [CL]', 'https://a.example/2.m3u8')),
      ],
      noTable,
    );

    expect(channels.map((c) => c.name)).toEqual(['Gamma', 'Alfa', 'Beta']);
  });

  it('keeps only the entries each Lista de origen is meant for', () => {
    const { channels } = mergeChile(
      [
        alplox(...entry('De Chile [CL]', 'https://a.example/cl.m3u8'), ...entry('De Peru [PE]', 'https://a.example/pe.m3u8'), ...entry('Sin pais', 'https://a.example/none.m3u8')),
        freeTv(
          ...entry('Free Chile', 'https://f.example/cl.m3u8', ' group-title="Chile"'),
          ...entry('Free Peru', 'https://f.example/pe.m3u8', ' group-title="Peru"'),
          ...entry('Free por pais', 'https://f.example/c2.m3u8', ' tvg-country="CL" group-title="Otros"'),
        ),
        iptvOrg(...entry('Todo iptv', 'https://i.example/1.m3u8')),
      ],
      noTable,
    );

    expect(channels.map((c) => c.name)).toEqual(['De Chile', 'Todo iptv', 'Free Chile', 'Free por pais']);
  });

  it('shows the Grupos in Spanish: the table decides, else the translation of the origin', () => {
    const { channels } = mergeChile(
      [
        alplox(
          ...entry('Con tabla [CL]', 'https://a.example/1.m3u8', ' group-title="general"'),
          ...entry('Sin tabla [CL]', 'https://a.example/2.m3u8', ' group-title="news"'),
          ...entry('Con mapa [CL]', 'https://a.example/3.m3u8', ' group-title="mi grupo"'),
        ),
        iptvOrg(...entry('Sin grupo (720p)', 'https://i.example/4.m3u8', ' group-title="Animation;Kids"'), ...entry('Con tabla (720p)', 'https://i.example/5.m3u8', ' group-title="Undefined"')),
        freeTv(...entry('Chile a secas', 'https://f.example/6.m3u8', ' group-title="Chile"')),
      ],
      { canales: [{ clave: 'con tabla [cl]', nombre: 'Con tabla', grupo: 'Noticias' }], grupos: { 'mi grupo': 'Mis cosas', Chile: 'General' } },
    );

    expect(channels.map((c) => [c.name, c.group])).toEqual([
      ['Con tabla', 'Noticias'],
      ['Sin tabla', 'Noticias'],
      ['Con mapa', 'Mis cosas'],
      ['Sin grupo', 'Animación'],
      ['Chile a secas', 'General'],
    ]);
  });

  it('takes the logo of the first entry that has one', () => {
    const { channels } = mergeChile(
      [alplox(...entry('Logo [CL]', 'https://a.example/1.m3u8')), iptvOrg(...entry('Logo (720p)', 'https://i.example/1.m3u8', ' tvg-logo="https://i.example/logo.png"'))],
      noTable,
    );

    expect(channels[0]?.logo).toBe('https://i.example/logo.png');
  });

  it('leaves a Channel of the table that no Lista has out of the result, and says so', () => {
    const { channels, report } = mergeChile([alplox(...entry('TVN [CL]', 'https://a.example/1.m3u8'))], {
      canales: [{ clave: 'tvn [cl]', nombre: 'TVN' }, { clave: 'fantasma [cl]', nombre: 'Fantasma' }],
    });

    expect(channels.map((c) => c.key)).toEqual(['tvn [cl]']);
    expect(report.tablaSinFuentes).toEqual(['fantasma [cl]']);
  });

  it('counts the http Sources in the report', () => {
    const { report } = mergeChile([iptvOrg(...entry('A (720p)', 'http://x.example/1.m3u8'), ...entry('B (720p)', 'https://x.example/2.m3u8'))], noTable);

    expect(report).toMatchObject({ canales: 2, fuentes: 2, http: 1, conVariasFuentes: 0 });
  });
});

describe('mergeChile numbering', () => {
  const listas = (...names: string[]) => [alplox(...names.flatMap((name) => entry(`${name} [CL]`, `https://a.example/${name}.m3u8`)))];

  it('numbers in the order of the merge when it has no numbering, and says which numbering it ends with', () => {
    const result = mergeChile(listas('Uno', 'Dos'), noTable);

    expect(result.channels.map((c) => [c.number, c.key])).toEqual([
      [1, 'uno [cl]'],
      [2, 'dos [cl]'],
    ]);
    expect(result.numbering).toEqual({ siguiente: 3, numeros: { 'uno [cl]': 1, 'dos [cl]': 2 } });
  });

  it('keeps the numbers of the numbering, puts a new Channel last and reserves the number of one that left', () => {
    const before = { siguiente: 4, numeros: { 'uno [cl]': 1, 'dos [cl]': 2, 'tres [cl]': 3 } };

    const first = mergeChile(listas('Tres', 'Uno', 'Nuevo'), noTable, before);
    expect(first.channels.map((c) => [c.number, c.key])).toEqual([
      [1, 'uno [cl]'],
      [3, 'tres [cl]'],
      [4, 'nuevo [cl]'],
    ]);
    expect(first.numbering).toEqual({ siguiente: 5, numeros: { ...before.numeros, 'nuevo [cl]': 4 } });

    const second = mergeChile(listas('Dos', 'Tres', 'Uno', 'Nuevo'), noTable, first.numbering);
    expect(second.channels.map((c) => c.number)).toEqual([1, 2, 3, 4]);
    expect(second.numbering).toEqual(first.numbering);
  });
});

describe('posibles duplicados', () => {
  const names = (origins: ChileOrigin[], table: ChileTable = noTable) =>
    mergeChile(origins, table).report.posiblesDuplicados.map((d) => [d.canales[0].nombre, d.canales[1].nombre, d.motivo]);

  it('lists Channels where one normalized name contains the other', () => {
    const found = names([alplox(...entry('Radio La Clave [CL]', 'https://a.example/1.m3u8')), iptvOrg(...entry('La Clave (720p)', 'https://i.example/1.m3u8'))]);

    expect(found).toEqual([['Radio La Clave', 'La Clave', 'contiene']]);
  });

  it('lists Channels that differ by a space, or by two letters when the name is long', () => {
    const found = names([iptvOrg(...entry('Solo TV', 'https://i.example/1.m3u8'), ...entry('SoloTV', 'https://i.example/2.m3u8'), ...entry('Radio Contivision', 'https://i.example/3.m3u8'), ...entry('Radio Contivison', 'https://i.example/4.m3u8'))]);

    expect(found).toEqual([
      ['Solo TV', 'SoloTV', 'parecido'],
      ['Radio Contivision', 'Radio Contivison', 'parecido'],
    ]);
  });

  it('does not list Channels that were merged, nor short or clearly different names', () => {
    const found = names([
      iptvOrg(...entry('Mega (720p)', 'https://i.example/1.m3u8'), ...entry('Mega 2 (720p)', 'https://i.example/2.m3u8'), ...entry('TVN (720p)', 'https://i.example/3.m3u8'), ...entry('TVN 3 (720p)', 'https://i.example/4.m3u8')),
      freeTv(...entry('Mega', 'https://f.example/1.m3u8', ' group-title="Chile"')),
    ]);

    expect(found).toEqual([]);
  });
});

describe('writeChileM3u', () => {
  const merged = () =>
    mergeChile(
      [
        alplox(...entry('Mega (1) [CL]', 'https://a.example/mega1.m3u8', ' tvg-logo="https://a.example/mega.png" group-title="general"'), ...entry('Mega (2) [CL]', 'https://a.example/mega2.m3u8')),
        iptvOrg(...entry('Sin Logo (720p)', 'https://i.example/s.m3u8', ' group-title="News"')),
      ],
      noTable,
    ).channels;

  it('writes one entry per Source, with the same tvg-id and tvg-chno for all the Sources of a Channel', () => {
    const text = writeChileM3u(merged());

    expect(text.split('\n')).toEqual([
      '#EXTM3U',
      '#EXTINF:-1 tvg-id="mega [cl]" tvg-chno="1" tvg-logo="https://a.example/mega.png" group-title="General",Mega [CL]',
      'https://a.example/mega1.m3u8',
      '#EXTINF:-1 tvg-id="mega [cl]" tvg-chno="1" tvg-logo="https://a.example/mega.png" group-title="General",Mega [CL]',
      'https://a.example/mega2.m3u8',
      '#EXTINF:-1 tvg-id="sin logo [cl]" tvg-chno="2" group-title="Noticias",Sin Logo [CL]',
      'https://i.example/s.m3u8',
      '',
    ]);
  });

  it('writes the Channels in number order, with the gaps of the numbering, and the importer reads them back so', () => {
    const { channels } = mergeChile(
      [alplox(...entry('Uno [CL]', 'https://a.example/1.m3u8'), ...entry('Dos [CL]', 'https://a.example/2.m3u8'), ...entry('Tres [CL]', 'https://a.example/3.m3u8'))],
      noTable,
      { siguiente: 11, numeros: { 'tres [cl]': 3, 'uno [cl]': 9, 'cuatro [cl]': 5 } },
    );

    const text = writeChileM3u(channels);

    expect(text).toContain('tvg-chno="3"');
    expect(importPlaylist(text, { country: 'CL' }).map((c) => [c.number, c.name])).toEqual([
      [3, 'Tres'],
      [9, 'Uno'],
      [11, 'Dos'],
    ]);
  });

  it('is read back by the importer as the same Channels and Sources', () => {
    const channels = importPlaylist(writeChileM3u(merged()), { country: 'CL' });

    expect(channels.map((c) => [c.key, c.number, c.name, c.group, c.sources.length])).toEqual([
      ['mega [cl]', 1, 'Mega', 'General', 2],
      ['sin logo [cl]', 2, 'Sin Logo', 'Noticias', 1],
    ]);
  });
});

describe('parseChileTable', () => {
  it('reads the table, with optional fields', () => {
    const table = parseChileTable(JSON.stringify({ canales: [{ clave: 'a [cl]', nombre: 'A' }], excluir: ['X'], grupos: { Chile: 'General' } }));

    expect(table).toEqual({ canales: [{ clave: 'a [cl]', nombre: 'A' }], excluir: ['X'], grupos: { Chile: 'General' } });
  });

  it('rejects a repeated clave', () => {
    const text = JSON.stringify({ canales: [{ clave: 'a [cl]', nombre: 'A' }, { clave: 'a [cl]', nombre: 'B' }] });

    expect(() => parseChileTable(text)).toThrow(/a \[cl\]/);
  });

  it('rejects a name that two Channels would claim', () => {
    const text = JSON.stringify({ canales: [{ clave: 'a [cl]', nombre: 'A', alias: ['Canal 13'] }, { clave: 'b [cl]', nombre: 'B', alias: ['13 HD'] }] });

    expect(() => parseChileTable(text)).toThrow(/13/);
  });

  it('rejects a table that is not one', () => {
    expect(() => parseChileTable('{"canales": [{"nombre": "sin clave"}]}')).toThrow(/clave/);
    expect(() => parseChileTable('[]')).toThrow(/canales/);
  });
});

describe('Verteles Chile with the real Listas', () => {
  const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
  const alploxText = read('./fixtures/alplox-2026-11-26.m3u');
  const origins: ChileOrigin[] = [
    { id: 'alplox', priority: 1, filter: 'country-tag', text: alploxText },
    { id: 'iptv-org', priority: 2, filter: 'all', text: read('./fixtures/chile/iptv-org-cl-2026-12-09.m3u') },
    { id: 'free-tv', priority: 3, filter: 'chile-group', text: read('./fixtures/chile/free-tv-chile-2026-12-09.m3u8') },
  ];
  const table = parseChileTable(readFileSync(new URL('../../../data/chile/canales.json', import.meta.url), 'utf8'));
  const result = mergeChile(origins, table);
  const imported = importPlaylist(writeChileM3u(result.channels), { country: 'CL' });

  it('gives every Chilean Channel of Alplox the same key the importer gives it today', () => {
    const today = importPlaylist(alploxText, { country: 'CL' });
    const keys = new Map(imported.map((c) => [c.key, c]));

    expect(today).toHaveLength(106);
    for (const channel of today) {
      const merged = keys.get(channel.key);
      expect(merged, channel.key).toBeDefined();
      // Never a Source less than the Lista had, but the ones the table excludes on purpose (a test signal).
      for (const source of channel.sources) if (!table.excluirFuentes?.includes(source)) expect(merged?.sources, channel.key).toContain(source);
    }
  });

  it('imports without losing a Channel or a Source on the way', () => {
    expect(imported).toHaveLength(result.channels.length);
    expect(imported.reduce((sum, c) => sum + c.sources.length, 0)).toBe(result.report.fuentes);
    expect(imported.every((c) => c.country === 'CL')).toBe(true);
  });

  it('gives about 270 Channels, more of them with 2+ Sources than Alplox alone', () => {
    expect(result.report.canales).toBeGreaterThanOrEqual(255);
    expect(result.report.canales).toBeLessThanOrEqual(285);
    expect(result.report.conVariasFuentes).toBeGreaterThan(50);
    expect(result.report.fuentes).toBeGreaterThan(183);
  });

  it('joins the principal Channels that every Lista names differently', () => {
    const named = (needle: string) => result.channels.filter((c) => c.name.toLowerCase().includes(needle));

    expect(named('t13')).toHaveLength(1);
    expect(named('canal 13')).toHaveLength(1);
    const sourcesOf = (key: string) => result.channels.find((c) => c.key === key)?.sources.length ?? 0;
    for (const key of ['mega [cl]', 'ucv tv [cl]']) expect(sourcesOf(key), key).toBeGreaterThanOrEqual(3);
    // Canal 13 and TVN: Alplox's only entry shows color bars or stripes, excluded by URL; iptv-org and Free-TV bring the rest.
    for (const key of ['canal 13 (senal de pruebas) [cl]', 'tvn [cl]', 't13 - teletrece [cl]', 'chilevision [cl]', 'tv chile [cl]']) expect(sourcesOf(key), key).toBeGreaterThanOrEqual(2);
  });

  it('keeps every Channel in a Grupo in Spanish', () => {
    // The Grupos of the Listas de origen are lowercase or English ("news", "Culture", "Chile"); the Spanish ones start in capitals.
    for (const channel of result.channels) expect(channel.group, channel.name).toMatch(/^\p{Lu}/u);
    expect(result.channels.map((c) => c.group)).not.toContain('Chile');
    expect(result.channels.map((c) => c.group)).not.toContain('Undefined');
  });

  it('has no Channel in the table that no Lista de origen has', () => {
    expect(result.report.tablaSinFuentes).toEqual([]);
  });
});
