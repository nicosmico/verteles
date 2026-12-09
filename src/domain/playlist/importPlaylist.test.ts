import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { importPlaylist, importPlaylistInChunks } from './importPlaylist';

const m3u = (...lines: string[]) => ['#EXTM3U', ...lines].join('\n');

describe('importPlaylist', () => {
  it('turns an M3U entry into a numbered Channel with its Source', () => {
    const channels = importPlaylist(
      m3u(
        '#EXTINF:-1 tvg-logo="https://logo.example/24h.png" group-title="news", 24 horas',
        'https://stream.example/24h.m3u8',
      ),
    );

    expect(channels).toEqual([
      {
        key: '24 horas',
        number: 1,
        name: '24 horas',
        logo: 'https://logo.example/24h.png',
        group: 'news',
        country: null,
        sources: ['https://stream.example/24h.m3u8'],
      },
    ]);
  });

  it('reads the País from the tag that ends the name', () => {
    const [channel] = importPlaylist(m3u('#EXTINF:-1, 24 horas [CL]', 'https://stream.example/24h.m3u8'));

    expect(channel).toMatchObject({ name: '24 horas', country: 'CL', key: '24 horas [cl]' });
  });

  it('merges entries that differ only by their (n) suffix into one Channel with its Sources in order', () => {
    const channels = importPlaylist(
      m3u(
        '#EXTINF:-1 tvg-logo="https://logo.example/atacama.png" group-title="general", Atacama TV (1) [CL]',
        'https://one.example/atacama.m3u8',
        '#EXTINF:-1, Atacama TV (2) [CL]',
        'https://two.example/atacama.m3u8',
        '#EXTINF:-1, Antofagasta TV [CL]',
        'https://one.example/antofagasta.m3u8',
        '#EXTINF:-1, Atacama TV (3) [CL]',
        'https://three.example/atacama.m3u8',
      ),
    );

    expect(channels).toEqual([
      {
        key: 'atacama tv [cl]',
        number: 1,
        name: 'Atacama TV',
        logo: 'https://logo.example/atacama.png',
        group: 'general',
        country: 'CL',
        sources: [
          'https://one.example/atacama.m3u8',
          'https://two.example/atacama.m3u8',
          'https://three.example/atacama.m3u8',
        ],
      },
      expect.objectContaining({ name: 'Antofagasta TV', number: 2 }),
    ]);
  });

  it('identifies a Channel ignoring accents and capitalization', () => {
    const channels = importPlaylist(
      m3u(
        '#EXTINF:-1, TELEVISIÓN Ñuble (1) [CL]',
        'https://one.example/nuble.m3u8',
        '#EXTINF:-1, Televisión Ñuble (2) [cl]',
        'https://two.example/nuble.m3u8',
      ),
    );

    expect(channels).toHaveLength(1);
    expect(channels[0]).toMatchObject({ key: 'television nuble [cl]', name: 'TELEVISIÓN Ñuble', country: 'CL' });
  });

  it('uses tvg-id as the Identidad de canal when the Lista provides it', () => {
    const channels = importPlaylist(
      m3u(
        '#EXTINF:-1 tvg-id="TVN.cl", TVN [CL]',
        'https://one.example/tvn.m3u8',
        '#EXTINF:-1 tvg-id="TVN.cl", TVN HD [CL]',
        'https://two.example/tvn.m3u8',
      ),
    );

    expect(channels).toEqual([expect.objectContaining({ key: 'TVN.cl', name: 'TVN', sources: [expect.any(String), expect.any(String)] })]);
  });

  it('keeps only the Channels of one País, numbered among themselves', () => {
    const channels = importPlaylist(
      m3u(
        '#EXTINF:-1, América TV [AR]',
        'https://one.example/america-ar.m3u8',
        '#EXTINF:-1, 24 horas [CL]',
        'https://one.example/24h.m3u8',
        '#EXTINF:-1, Net TV [AR]',
        'https://one.example/net.m3u8',
        '#EXTINF:-1, TVN [CL]',
        'https://one.example/tvn.m3u8',
      ),
      { country: 'CL' },
    );

    expect(channels.map(({ number, name }) => [number, name])).toEqual([
      [1, '24 horas'],
      [2, 'TVN'],
    ]);
  });

  it('tolerates the mess of real Listas', () => {
    const text = [
      '\uFEFF#EXTM3U x-tvg-url="https://epg.example"',
      '',
      '# a comment',
      '#EXTINF:-1 tvg-name="Mega, el canal" group-title="general", Mega [CL]',
      '#EXTVLCOPT:http-user-agent=Mozilla',
      'https://one.example/mega.m3u8',
      '#EXTINF:-1, Without URL [CL]',
      '#EXTINF:-1,Chilevisión [CL]',
      'https://one.example/chv.m3u8',
      'https://orphan.example/no-extinf.m3u8',
    ].join('\r\n');

    expect(importPlaylist(text)).toEqual([
      expect.objectContaining({ number: 1, name: 'Mega', group: 'general', sources: ['https://one.example/mega.m3u8'] }),
      expect.objectContaining({ number: 2, name: 'Chilevisión', logo: null, group: null, sources: ['https://one.example/chv.m3u8'] }),
    ]);
  });

  it('imports the real Alplox Lista: 188 Chilean entries become 106 Channels', () => {
    // Snapshot of https://raw.githubusercontent.com/Alplox/json-teles/refs/heads/main/channels.m3u.
    // The expected counts were computed independently with shell tools.
    const text = readFileSync(new URL('./fixtures/alplox-2026-11-26.m3u', import.meta.url), 'utf8');

    const chile = importPlaylist(text, { country: 'CL' });

    expect(chile).toHaveLength(106);
    expect(chile.reduce((total, channel) => total + channel.sources.length, 0)).toBe(188);
    expect(chile[0]).toMatchObject({ number: 1, name: '24 horas', country: 'CL' });
    expect(chile.at(-1)?.number).toBe(106);
  });
});

describe('importPlaylist with tvg-chno', () => {
  const chno = (n: string | number, title: string, url = `https://s/${title}.m3u8`) => `#EXTINF:-1 tvg-chno="${n}",${title}\n${url}`;
  const numbered = (text: string) => importPlaylist(text).map((c) => [c.number, c.name]);

  it('gives each Channel its tvg-chno, gaps included, and orders them by it', () => {
    expect(numbered(m3u(chno(7, 'Siete'), chno(1, 'Uno'), chno(4, 'Cuatro')))).toEqual([
      [1, 'Uno'],
      [4, 'Cuatro'],
      [7, 'Siete'],
    ]);
  });

  it('numbers by position, as always, when no entry carries a tvg-chno', () => {
    expect(numbered(m3u('#EXTINF:-1,Uno\nhttps://s/1.m3u8', '#EXTINF:-1,Dos\nhttps://s/2.m3u8'))).toEqual([
      [1, 'Uno'],
      [2, 'Dos'],
    ]);
  });

  it('lets the first Channel win a repeated tvg-chno; the later one goes after the highest number', () => {
    expect(numbered(m3u(chno(2, 'Primero'), chno(2, 'Repetido'), chno(5, 'Cinco'), chno(5, 'Otro repetido')))).toEqual([
      [2, 'Primero'],
      [5, 'Cinco'],
      [6, 'Repetido'],
      [7, 'Otro repetido'],
    ]);
  });

  it('puts the Channels without a tvg-chno after the highest number, in the order of the Lista', () => {
    expect(numbered(m3u('#EXTINF:-1,Sin número\nhttps://s/a.m3u8', chno(3, 'Tres'), '#EXTINF:-1,Otro sin número\nhttps://s/b.m3u8'))).toEqual([
      [3, 'Tres'],
      [4, 'Sin número'],
      [5, 'Otro sin número'],
    ]);
  });

  it('ignores a tvg-chno that is not a positive whole number', () => {
    expect(numbered(m3u(chno(2, 'Dos'), chno(0, 'Cero'), chno('-4', 'Negativo'), chno('abc', 'Letras'), chno('3.5', 'Decimal'), chno('', 'Vacío')))).toEqual([
      [2, 'Dos'],
      [3, 'Cero'],
      [4, 'Negativo'],
      [5, 'Letras'],
      [6, 'Decimal'],
      [7, 'Vacío'],
    ]);
  });

  it('reads the tvg-chno of the first entry of a Channel and keeps all its Sources', () => {
    const channels = importPlaylist(
      m3u('#EXTINF:-1 tvg-id="a" tvg-chno="9",A\nhttps://s/a1.m3u8', '#EXTINF:-1 tvg-id="a" tvg-chno="3",A\nhttps://s/a2.m3u8', chno(4, 'B')),
    );

    expect(channels.map((c) => [c.number, c.name, c.sources.length])).toEqual([
      [4, 'B', 1],
      [9, 'A', 2],
    ]);
  });

  it('gives the same result in chunks', async () => {
    const text = m3u(chno(7, 'Siete'), chno(1, 'Uno'));

    expect(await importPlaylistInChunks(text, { chunkSize: 1, yieldThread: async () => {} })).toEqual(importPlaylist(text));
  });
});

describe('importPlaylist of an iptv-org Lista', () => {
  const entry = (id: string, title: string, url: string, group = 'News') =>
    `#EXTINF:-1 tvg-id="${id}" tvg-logo="https://logo.example/x.png" group-title="${group}",${title}\n${url}`;

  it('shows the Channel without quality and flags, in a Grupo in Spanish', () => {
    const [channel] = importPlaylist(m3u(entry('13C.cl@SD', '13C (1080p) [Not 24/7]', 'https://s/13c.m3u8', 'Culture')), { iptvOrg: true });

    expect(channel).toMatchObject({ key: '13C.cl', name: '13C', group: 'Cultura', country: null, sources: ['https://s/13c.m3u8'] });
  });

  it('is one Channel with several Sources when a name comes in several qualities, the best first', () => {
    const channels = importPlaylist(
      m3u(
        entry('TVN.cl@SD', 'TVN (480p)', 'https://s/480.m3u8'),
        entry('TVN.cl@HD', 'TVN (1080p)', 'https://s/1080.m3u8'),
        entry('TVN.cl', 'TVN (720p)', 'https://s/720.m3u8'),
        entry('Otro.cl', 'Otro', 'https://s/otro.m3u8'),
      ),
      { iptvOrg: true },
    );

    expect(channels.map((c) => c.name)).toEqual(['TVN', 'Otro']);
    expect(channels[0]?.sources).toEqual(['https://s/1080.m3u8', 'https://s/720.m3u8', 'https://s/480.m3u8']);
    expect(channels[1]?.number).toBe(2);
  });

  it('leaves a geo-blocked Source after the ones that work, and groups by name when there is no tvg-id', () => {
    const [channel] = importPlaylist(
      m3u(
        '#EXTINF:-1,Canal 9 (1080p) [Geo-blocked]\nhttps://s/blocked.m3u8',
        '#EXTINF:-1,Canal 9 (360p)\nhttps://s/open.m3u8',
      ),
      { iptvOrg: true },
    );

    expect(channel?.sources).toEqual(['https://s/open.m3u8', 'https://s/blocked.m3u8']);
  });

  it('is not applied to other Listas', () => {
    const [channel] = importPlaylist(m3u(entry('TVN.cl@SD', 'TVN (480p)', 'https://s/480.m3u8')));
    expect(channel).toMatchObject({ key: 'TVN.cl@SD', name: 'TVN (480p)', group: 'News' });
  });
});
