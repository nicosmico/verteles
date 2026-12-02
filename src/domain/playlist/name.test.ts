import { describe, expect, it } from 'vitest';
import { proposeName } from './name';

describe('proposed name of a Lista', () => {
  it('comes from the file name, without extension, capitalized', () => {
    expect(proposeName('https://tv.example.com/deportes.m3u')).toBe('Deportes');
    expect(proposeName('https://tv.example.com/listas/mi-lista_nueva.m3u8?token=abc')).toBe('Mi lista nueva');
  });

  it('keeps short country-like names in capitals', () => {
    expect(proposeName('https://iptv-org.github.io/iptv/countries/cl.m3u')).toBe('CL');
  });

  it('skips generic file names and uses the folder before them', () => {
    expect(proposeName('https://example.com/futbol/playlist.m3u')).toBe('Futbol');
    expect(proposeName('https://raw.githubusercontent.com/Alplox/json-teles/refs/heads/main/channels.m3u')).toBe('Json teles');
  });

  it('falls back to the host when the path says nothing', () => {
    expect(proposeName('https://tv.example.com/')).toBe('tv.example.com');
    expect(proposeName('https://www.example.com/index.m3u')).toBe('example.com');
  });

  it('is short enough for a row and empty when there is no address yet', () => {
    expect(proposeName(`https://example.com/${'a'.repeat(100)}.m3u`).length).toBeLessThanOrEqual(40);
    expect(proposeName('no es una url')).toBe('');
    expect(proposeName('')).toBe('');
  });
});
