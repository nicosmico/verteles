/** A Lista sugerida: an imported Lista the app offers ready to add. See CONTEXT.md. */
export interface SuggestedPlaylist {
  name: string;
  url: string;
  /** Keep only Channels of this País. */
  country: string;
}

/**
 * Verteles Chile, added and active by default: the Lista that Verteles builds every day from its Listas de origen
 * (ADR-0013). Its names carry `[CL]`, so it keeps the País filter. There is no fallback Lista: when it cannot be
 * downloaded the app uses the copy saved on the device.
 */
export const CHILE: SuggestedPlaylist = {
  name: 'Verteles Chile',
  url: 'https://nicosmico.github.io/verteles/chile/chile.m3u',
  country: 'CL',
};

/**
 * Where the Lista de Chile came from before `v0.6.0` (Alplox), and the name it had. A device that installed an older
 * version still holds the Lista under this URL: it is its `id`, which Favoritos, Canales ocultos and the Lista activa
 * hang from, so the id stays and only the url and the name change (see `readLibrary`).
 */
export const LEGACY_CHILE_URL = 'https://raw.githubusercontent.com/Alplox/json-teles/refs/heads/main/channels.m3u';
export const LEGACY_CHILE_NAME = 'Chile';
