import { describe, expect, it } from 'vitest';
import { buildCatalog, COUNTRY_CODES, countryName, suggestedCountry } from './countryCatalog';
import { countryPlaylistUrl } from './iptvOrg';

const spanish: Record<string, string> = { CL: 'Chile', AR: 'Argentina', GB: 'Reino Unido', AE: 'Emiratos Árabes Unidos', AL: 'Albania', ES: 'España' };
const names = { of: (code: string) => spanish[code] };

describe('Listas sugeridas por país', () => {
  it('offers the 250 countries iptv-org has, once each, in uppercase', () => {
    expect(COUNTRY_CODES).toHaveLength(250);
    expect(new Set(COUNTRY_CODES).size).toBe(250);
    expect(COUNTRY_CODES.every((code) => /^[A-Z]{2}$/.test(code))).toBe(true);
    expect(COUNTRY_CODES).toContain('UK');
    expect(COUNTRY_CODES).toContain('XK');
  });

  it('names a country in Spanish, and falls back to its code', () => {
    expect(countryName('CL', names)).toBe('Chile');
    expect(countryName('UK', names)).toBe('Reino Unido');
    expect(countryName('ZZ', names)).toBe('ZZ');
    expect(countryName('CL', null)).toBe('CL');
    expect(countryName('CL', { of: () => { throw new RangeError('bad'); } })).toBe('CL');
  });

  it('lists countries alphabetically by their Spanish name, with the URL of their Lista', () => {
    const entries = buildCatalog({ addedUrls: [], displayNames: names });
    const named = entries.filter((e) => spanish[e.code === 'UK' ? 'GB' : e.code]);

    expect(named.map((e) => e.name)).toEqual(['Albania', 'Argentina', 'Chile', 'Emiratos Árabes Unidos', 'España', 'Reino Unido']);
    expect(entries.find((e) => e.code === 'CL')?.url).toBe(countryPlaylistUrl('CL'));
  });

  it('marks the countries already added', () => {
    const entries = buildCatalog({ addedUrls: [countryPlaylistUrl('AR'), 'https://other.example/x.m3u'], displayNames: names });

    expect(entries.filter((e) => e.added).map((e) => e.code)).toEqual(['AR']);
  });

  it("puts the viewer's likely country first as the suggested one", () => {
    const entries = buildCatalog({ addedUrls: [], displayNames: names, language: 'es-CL' });

    expect(entries[0]).toMatchObject({ code: 'CL', suggested: true });
    expect(entries.filter((e) => e.suggested)).toHaveLength(1);
    expect(entries).toHaveLength(250);
  });

  it('does not suggest a country whose name an existing Lista already has, and saves it apart', () => {
    const entries = buildCatalog({ addedUrls: [], existingNames: ['Chile'], displayNames: names, language: 'es-CL' });

    expect(entries.some((e) => e.suggested)).toBe(false);
    expect(entries.find((e) => spanish[e.code])?.name).toBe('Albania');
    expect(entries.find((e) => e.code === 'CL')?.saveName).toBe('Chile (iptv-org)');
    expect(entries.find((e) => e.code === 'AR')?.saveName).toBe('Argentina');
  });

  it('suggests nothing when the language has no region, or it has no Lista', () => {
    expect(suggestedCountry('es')).toBeNull();
    expect(suggestedCountry('es-419')).toBeNull();
    expect(suggestedCountry('en-US')).toBe('US');
    expect(suggestedCountry('en-GB')).toBe('UK');
    expect(suggestedCountry('xx-QQ')).toBeNull();
    expect(suggestedCountry(undefined)).toBeNull();
  });
});
