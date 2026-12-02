import { countryPlaylistUrl } from './iptvOrg';

/**
 * The countries iptv-org has a Lista for (its country index: ISO 3166 alpha-2 plus Kosovo, with "UK" for the
 * United Kingdom). Baked in so the index is never downloaded; this module loads only when the catalog opens.
 */
export const COUNTRY_CODES: readonly string[] = (
  'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT ' +
  'BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ' +
  'ER ES ET FI FJ FK FM FO FR GA UK GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT ' +
  'HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS ' +
  'LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI ' +
  'NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG ' +
  'SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG ' +
  'UM US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW'
).split(' ');

/** Something that names a region, like an `Intl.DisplayNames` for Spanish. */
export interface RegionNames {
  of(code: string): string | undefined;
}

/** The names of the countries in Spanish; null where the browser cannot (the codes are shown instead). */
export function spanishRegionNames(): RegionNames | null {
  try {
    return new Intl.DisplayNames(['es'], { type: 'region', fallback: 'code' });
  } catch {
    return null;
  }
}

/** A country in Spanish, or its code when the browser does not know it. */
export function countryName(code: string, names: RegionNames | null): string {
  try {
    // iptv-org says "UK"; ISO says "GB".
    const name = names?.of(code === 'UK' ? 'GB' : code);
    return name || code;
  } catch {
    return code;
  }
}

/** The country a browser language points to (es-CL → CL), if iptv-org has a Lista for it. */
export function suggestedCountry(language: string | undefined): string | null {
  const region = /^[A-Za-z]{2,3}-([A-Za-z]{2})\b/.exec(language ?? '')?.[1]?.toUpperCase();
  const code = region === 'GB' ? 'UK' : region;
  return code && COUNTRY_CODES.includes(code) ? code : null;
}

export interface CatalogEntry {
  code: string;
  /** In Spanish. */
  name: string;
  /** Where its Lista is downloaded from. */
  url: string;
  /** The viewer already has this Lista. */
  added: boolean;
  /** The viewer's likely country: listed first. */
  suggested: boolean;
  /** The name its Lista is saved under: "<País> (iptv-org)" when a Lista already has the country's name. */
  saveName: string;
}

/** The catalog, alphabetical by Spanish name; the viewer's likely country goes first. */
export function buildCatalog(options: { addedUrls: readonly string[]; existingNames?: readonly string[]; displayNames?: RegionNames | null; language?: string }): CatalogEntry[] {
  const names = options.displayNames === undefined ? spanishRegionNames() : options.displayNames;
  const likely = suggestedCountry(options.language);
  const existing = new Set(options.existingNames ?? []);
  const entries = COUNTRY_CODES.map((code): CatalogEntry => {
    const url = countryPlaylistUrl(code);
    const name = countryName(code, names);
    const added = options.addedUrls.includes(url);
    // An added country is that very Lista, not a clash.
    const taken = !added && existing.has(name);
    // Suggesting the country is pointless when the Lista already named after it (the default Chile) exists.
    return { code, name, url, added, suggested: code === likely && !taken, saveName: taken ? `${name} (iptv-org)` : name };
  });
  let collator: Intl.Collator | null = null;
  try {
    collator = new Intl.Collator('es');
  } catch {
    // Without a collator, plain code order.
  }
  entries.sort((a, b) => Number(b.suggested) - Number(a.suggested) || (collator ? collator.compare(a.name, b.name) : a.name < b.name ? -1 : 1));
  return entries;
}
