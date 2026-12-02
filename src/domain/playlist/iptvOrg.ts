/**
 * Listas from iptv-org (the catalog of Listas sugeridas por país). Their format, confirmed against the real
 * files, is in docs/specs/fase-3-mis-listas.md.
 */
const HOST = 'iptv-org.github.io';

/** The Lista of a País (ISO 3166 alpha-2, as iptv-org spells it: "UK" for the United Kingdom). */
export function countryPlaylistUrl(code: string): string {
  return `https://${HOST}/iptv/countries/${code.toLowerCase()}.m3u`;
}

/** A Lista downloaded from iptv-org: its names, Grupos and qualities are tidied when imported. */
export function isIptvOrgUrl(url: string): boolean {
  try {
    return new URL(url).hostname === HOST;
  } catch {
    return false;
  }
}

// "(1080p)" and "[Geo-blocked]", "[Not 24/7]", "[Not 24/7;Geo-blocked]": always at the end of the name.
const SUFFIX = /\s*(\(\d{3,4}p\)|\[[^\]]*\])$/;

/** The Channel name without the quality and flag suffixes iptv-org adds. */
export function cleanChannelName(title: string): string {
  let name = title.trim();
  for (let next = name.replace(SUFFIX, ''); next !== name; next = name.replace(SUFFIX, '')) name = next;
  return name;
}

/** What the suffixes of a title say about its Source: the quality (0 when not said) and whether it is geo-blocked. */
export function qualityOf(title: string): { height: number; geoBlocked: boolean } {
  const height = /\((\d{3,4})p\)/.exec(title)?.[1];
  return { height: height ? Number(height) : 0, geoBlocked: /\[[^\]]*geo-blocked[^\]]*\]/i.test(title) };
}

const CATEGORIES: Readonly<Record<string, string>> = {
  news: 'Noticias',
  sports: 'Deportes',
  movies: 'Películas',
  music: 'Música',
  kids: 'Infantil',
  entertainment: 'Entretenimiento',
  series: 'Series',
  documentary: 'Documentales',
  religious: 'Religión',
  general: 'General',
  culture: 'Cultura',
  comedy: 'Comedia',
  lifestyle: 'Estilo de vida',
  education: 'Educación',
  business: 'Negocios',
  undefined: 'Otros',
  animation: 'Animación',
  classic: 'Clásicos',
  cooking: 'Cocina',
  family: 'Familia',
  legislative: 'Legislativo',
  outdoor: 'Aire libre',
  relax: 'Relax',
  science: 'Ciencia',
  shop: 'Compras',
  travel: 'Viajes',
  weather: 'Clima',
  auto: 'Autos',
  interactive: 'Interactivo',
  public: 'Público',
  xxx: 'Adultos',
};

/** An iptv-org category in Spanish (the first one when it lists several); unknown ones stay as they are. */
export function translateCategory(group: string): string {
  const first = (group.split(';')[0] ?? group).trim();
  return CATEGORIES[first.toLowerCase()] ?? first;
}
